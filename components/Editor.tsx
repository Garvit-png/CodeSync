import React, { useEffect, useRef } from 'react';
import { File, CursorUpdate, Snippet } from '../types';
import MonacoEditor, { useMonaco } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';

interface EditorProps {
  activeFile: File | null;
  onUpdate: (content: string) => void;
  onCursorChange?: (update: Omit<CursorUpdate, 'userId' | 'userName' | 'userColor'>) => void;
  remoteCursors?: Record<string, CursorUpdate>;
  theme: 'light' | 'dark';
  currentUserId?: string;
  lineNumberToReveal?: number | null;
  snippets?: Snippet[];
}

export const MonacoEditorWrapper: React.FC<EditorProps> = ({ 
  activeFile, 
  onUpdate, 
  onCursorChange,
  remoteCursors = {},
  theme,
  currentUserId,
  lineNumberToReveal,
  snippets = []
}) => {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const decorationIdsRef = useRef<string[]>([]);
  const styleElementRef = useRef<HTMLStyleElement | null>(null);
  const monacoInstance = useMonaco();

  // Initialize CSS for cursor colors
  useEffect(() => {
    if (!styleElementRef.current) {
      const style = document.createElement('style');
      style.id = 'collaborative-cursors-style';
      document.head.appendChild(style);
      styleElementRef.current = style;
    }
    
    return () => {
      if (styleElementRef.current) {
        document.head.removeChild(styleElementRef.current);
        styleElementRef.current = null;
      }
    };
  }, []);

  // Register Snippets
  useEffect(() => {
    if (!monacoInstance || !snippets) return;

    const disposables: monaco.IDisposable[] = [];
    const languages = ['javascript', 'html', 'css'];

    languages.forEach(lang => {
        const langSnippets = snippets.filter(s => s.language === 'all' || s.language === lang);
        if (langSnippets.length === 0) return;

        const provider = monacoInstance.languages.registerCompletionItemProvider(lang, {
            provideCompletionItems: (model, position) => {
                const word = model.getWordUntilPosition(position);
                const range = {
                    startLineNumber: position.lineNumber,
                    endLineNumber: position.lineNumber,
                    startColumn: word.startColumn,
                    endColumn: word.endColumn,
                };

                const suggestions = langSnippets.map(s => ({
                    label: s.trigger,
                    kind: monacoInstance.languages.CompletionItemKind.Snippet,
                    documentation: s.description || s.name,
                    insertText: s.content,
                    insertTextRules: monacoInstance.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                    range: range,
                    detail: s.name
                }));

                return { suggestions };
            }
        });
        disposables.push(provider);
    });

    return () => {
        disposables.forEach(d => d.dispose());
    };
  }, [monacoInstance, snippets]);

  // Handle reveal line (Search navigation)
  useEffect(() => {
    if (editorRef.current && lineNumberToReveal && activeFile) {
        editorRef.current.revealLineInCenter(lineNumberToReveal);
        editorRef.current.setPosition({ lineNumber: lineNumberToReveal, column: 1 });
        editorRef.current.focus();
        
        // Add a temporary decoration to highlight the line
        const decorations = editorRef.current.deltaDecorations([], [
            {
                range: new monaco.Range(lineNumberToReveal, 1, lineNumberToReveal, 1),
                options: {
                    isWholeLine: true,
                    className: 'myLineDecoration',
                    linesDecorationsClassName: 'myLineDecorationMargin'
                }
            }
        ]);
        
        // Remove highlighting after a short delay
        setTimeout(() => {
            if(editorRef.current) {
                 editorRef.current.deltaDecorations(decorations, []);
            }
        }, 500);
    }
  }, [lineNumberToReveal, activeFile?.id]); // Trigger when line changes or file switches

  // Update Decorations (Cursors) when remoteCursors change
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !activeFile) return;

    const newDecorations: monaco.editor.IModelDeltaDecoration[] = [];
    let cssRules = '';
    
    // Add custom style for search highlight
    cssRules += `
        .myLineDecoration {
            background: ${theme === 'dark' ? '#37373d' : '#e6e6e6'};
            transition: background 0.3s;
        }
    `;

    Object.values(remoteCursors).forEach((cursor) => {
      // Only show cursors for the current file and skip our own (if somehow looped back)
      if (cursor.fileId !== activeFile.id || cursor.userId === currentUserId) return;

      const className = `cursor-${cursor.userId}`;
      
      // Add CSS for this user's cursor
      // 1. The vertical line (cursor)
      // 2. The selection highlight
      // 3. The name tag
      cssRules += `
        .cursor-${cursor.userId} {
          border-left: 2px solid ${cursor.userColor} !important;
          position: relative;
        }
        .cursor-${cursor.userId}::after {
          content: "${cursor.userName}";
          position: absolute;
          top: -18px;
          left: -2px;
          background-color: ${cursor.userColor};
          color: white;
          font-family: 'Outfit', sans-serif;
          font-size: 10px;
          padding: 1px 4px;
          border-radius: 3px;
          white-space: nowrap;
          pointer-events: none;
          z-index: 10;
          opacity: 1;
        }
        .selection-${cursor.userId} {
          background-color: ${cursor.userColor}30 !important; /* 30% opacity hex */
        }
      `;

      // Cursor Decoration
      newDecorations.push({
        range: new monaco.Range(
          cursor.position.lineNumber, 
          cursor.position.column, 
          cursor.position.lineNumber, 
          cursor.position.column
        ),
        options: {
          className: className,
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          zIndex: 100
        }
      });

      // Selection Decoration (only if selection exists and is not collapsed)
      if (
        cursor.selection && 
        (cursor.selection.startLineNumber !== cursor.selection.endLineNumber || 
         cursor.selection.startColumn !== cursor.selection.endColumn)
      ) {
        newDecorations.push({
          range: new monaco.Range(
            cursor.selection.startLineNumber,
            cursor.selection.startColumn,
            cursor.selection.endLineNumber,
            cursor.selection.endColumn
          ),
          options: {
            className: `selection-${cursor.userId}`,
            stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges
          }
        });
      }
    });

    // Update Styles
    if (styleElementRef.current) {
      styleElementRef.current.textContent = cssRules;
    }

    // Apply decorations
    // deltaDecorations returns the new IDs of the decorations we just added
    decorationIdsRef.current = editor.deltaDecorations(decorationIdsRef.current, newDecorations);

  }, [remoteCursors, activeFile, currentUserId, theme]);


  const handleEditorDidMount = (editor: monaco.editor.IStandaloneCodeEditor) => {
    editorRef.current = editor;

    // Listen for cursor position changes
    editor.onDidChangeCursorPosition((e) => {
      if (!activeFile || !onCursorChange) return;
      
      const selection = editor.getSelection();
      onCursorChange({
        fileId: activeFile.id,
        position: { lineNumber: e.position.lineNumber, column: e.position.column },
        selection: selection ? {
          startLineNumber: selection.startLineNumber,
          startColumn: selection.startColumn,
          endLineNumber: selection.endLineNumber,
          endColumn: selection.endColumn
        } : {
          startLineNumber: e.position.lineNumber,
          startColumn: e.position.column,
          endLineNumber: e.position.lineNumber,
          endColumn: e.position.column
        }
      });
    });
  };

  if (!activeFile) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-[#1e1e1e] transition-colors duration-300">
        <svg className="w-24 h-24 mb-6 opacity-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
        <p className="text-lg font-medium opacity-50">Select a file to start coding</p>
        <p className="text-xs mt-2 opacity-30">VS Code Engine Ready</p>
      </div>
    );
  }

  // Map our simple languages to Monaco languages
  const languageMap: Record<string, string> = {
    'javascript': 'javascript',
    'html': 'html',
    'css': 'css'
  };

  return (
    <div className="w-full h-full overflow-hidden relative">
       <MonacoEditor
        height="100%"
        width="100%"
        language={languageMap[activeFile.language] || 'javascript'}
        value={activeFile.content}
        theme={(theme === 'dark' ? 'vs-dark' : 'light') as any}
        onChange={(value) => onUpdate(value || '')}
        onMount={handleEditorDidMount}
        loading={
          <div className="flex items-center justify-center h-full w-full bg-[#1e1e1e] text-white">
            <span className="animate-pulse">Loading VS Code Engine...</span>
          </div>
        }
        options={{
          minimap: { enabled: true },
          fontSize: 14,
          fontFamily: "'JetBrains Mono', monospace",
          fontLigatures: true,
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          smoothScrolling: true,
          contextmenu: true,
          autoClosingBrackets: 'always',
          autoClosingQuotes: 'always',
          formatOnPaste: true,
          formatOnType: true,
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          padding: { top: 16, bottom: 16 },
          roundedSelection: true,
          renderLineHighlight: 'all',
          scrollbar: {
            verticalScrollbarSize: 10,
            horizontalScrollbarSize: 10,
            useShadows: false,
          }
        }}
      />
    </div>
  );
};

export const Editor = MonacoEditorWrapper;
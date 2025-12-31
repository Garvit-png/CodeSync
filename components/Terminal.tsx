import React, { useState, useEffect, useRef } from 'react';
import { TerminalLogEntry, File } from '../types';
import { v4 as uuidv4 } from 'uuid';

interface TerminalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: TerminalLogEntry[];
  onCommand: (command: string, logs: TerminalLogEntry[]) => void;
  files: File[];
  userName: string;
}

export const Terminal: React.FC<TerminalProps> = ({ isOpen, onClose, logs, onCommand, files, userName }) => {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [logs, isOpen]);

  const executeCode = (code: string): string[] => {
    const output: string[] = [];
    
    // Mock Console to capture output
    const mockConsole = {
      log: (...args: any[]) => output.push(args.map(a => String(a)).join(' ')),
      error: (...args: any[]) => output.push('Error: ' + args.map(a => String(a)).join(' ')),
      warn: (...args: any[]) => output.push('Warning: ' + args.map(a => String(a)).join(' ')),
    };

    try {
      // Create a function with the code and inject mock console
      // We wrap it in an async function to allow basic async/await usage if needed, 
      // though strictly sync for this simple demo
      const func = new Function('console', `
        try {
          ${code}
        } catch (e) {
          console.error(e.message);
        }
      `);
      
      func(mockConsole);
    } catch (e: any) {
      output.push(`Runtime Error: ${e.message}`);
    }
    
    return output;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const command = input.trim();
    const newLogs: TerminalLogEntry[] = [
      {
        id: uuidv4(),
        type: 'command',
        text: command,
        timestamp: Date.now(),
        userName: userName
      }
    ];

    const args = command.split(' ');
    const cmd = args[0];

    // --- Command Processing Logic ---
    
    if (cmd === 'clear') {
       // Special case handled by parent or just ignored here, usually returns empty logs
       // But strictly speaking we just want to clear view. For sync reasons, we usually just append.
       // Let's treat 'clear' as a local view clear if we wanted, but for collaboration we append.
       // We'll just output a divider.
       newLogs.push({ id: uuidv4(), type: 'info', text: '--- Console Cleared ---', timestamp: Date.now() });
    } 
    else if (cmd === 'ls') {
      const fileList = files.map(f => f.name).join('  ');
      newLogs.push({ id: uuidv4(), type: 'output', text: fileList, timestamp: Date.now() });
    }
    else if (cmd === 'echo') {
      newLogs.push({ id: uuidv4(), type: 'output', text: args.slice(1).join(' '), timestamp: Date.now() });
    }
    else if (cmd === 'npm') {
      if (args[1] === 'install' || args[1] === 'i') {
        const pkg = args[2] || 'packages';
        newLogs.push({ id: uuidv4(), type: 'info', text: `> npm install ${pkg}`, timestamp: Date.now() });
        newLogs.push({ id: uuidv4(), type: 'info', text: `[..................] / fetchMetadata: sill resolveWithNewModule ${pkg}...`, timestamp: Date.now() + 10 });
        newLogs.push({ id: uuidv4(), type: 'output', text: `+ ${pkg}@latest`, timestamp: Date.now() + 50 });
        newLogs.push({ id: uuidv4(), type: 'success', text: `added 1 package in 0.5s`, timestamp: Date.now() + 60 });
        newLogs.push({ id: uuidv4(), type: 'info', text: `(Simulation: Packages are not actually installed in browser environment)`, timestamp: Date.now() + 60 });
      } else {
        newLogs.push({ id: uuidv4(), type: 'output', text: `Usage: npm install <package>`, timestamp: Date.now() });
      }
    }
    else if (cmd === 'node') {
      const fileName = args[1];
      if (!fileName) {
        newLogs.push({ id: uuidv4(), type: 'output', text: 'Welcome to Node.js v18.0.0 (Simulated). Type .exit to exit.', timestamp: Date.now() });
      } else {
        const file = files.find(f => f.name === fileName);
        if (!file) {
          newLogs.push({ id: uuidv4(), type: 'error', text: `Error: Cannot find module '${fileName}'`, timestamp: Date.now() });
        } else if (file.language !== 'javascript') {
          newLogs.push({ id: uuidv4(), type: 'error', text: `Error: '${fileName}' is not a JavaScript file`, timestamp: Date.now() });
        } else {
          // Execute the file content
          const executionOutput = executeCode(file.content);
          executionOutput.forEach(line => {
             newLogs.push({ id: uuidv4(), type: 'output', text: line, timestamp: Date.now() });
          });
        }
      }
    } 
    else {
      newLogs.push({ id: uuidv4(), type: 'error', text: `bash: ${cmd}: command not found`, timestamp: Date.now() });
    }

    onCommand(command, newLogs);
    setInput('');
  };

  if (!isOpen) return null;

  return (
    <div className="h-48 border-t border-gray-200 dark:border-white/5 bg-[#1e1e1e] text-gray-300 font-mono text-sm flex flex-col">
      <div className="flex items-center justify-between px-4 py-1 bg-[#252526] border-b border-black/20 select-none">
        <div className="flex items-center gap-4">
            <span className="text-xs uppercase font-bold tracking-wider hover:text-white cursor-pointer border-b border-white">Terminal</span>
            <span className="text-xs uppercase font-bold tracking-wider hover:text-white cursor-pointer text-gray-500">Output</span>
            <span className="text-xs uppercase font-bold tracking-wider hover:text-white cursor-pointer text-gray-500">Debug Console</span>
        </div>
        <div className="flex items-center gap-2">
            <button onClick={onClose} className="text-gray-400 hover:text-white">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-1" onClick={() => inputRef.current?.focus()}>
        {logs.map(log => (
          <div key={log.id} className={`${log.type === 'error' ? 'text-red-400' : log.type === 'command' ? 'text-white font-bold mt-2' : log.type === 'success' ? 'text-green-400' : 'text-gray-300'}`}>
            {log.type === 'command' && (
               <span className="text-blue-400 mr-2">
                  {log.userName ? `${log.userName} $` : '$'}
               </span>
            )}
            {log.text}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-2 bg-[#252526] flex items-center gap-2">
         <span className="text-blue-400 font-bold">$</span>
         <input 
            ref={inputRef}
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 bg-transparent border-none outline-none text-white placeholder-gray-600"
            placeholder="Try: npm install, node script.js, ls..."
            autoComplete="off"
            spellCheck="false"
         />
      </form>
    </div>
  );
};
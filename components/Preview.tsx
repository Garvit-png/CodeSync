import React, { useMemo } from 'react';
import { File } from '../types';

interface PreviewProps {
  files: File[];
  refreshTrigger: number;
}

export const Preview: React.FC<PreviewProps> = ({ files, refreshTrigger }) => {
  const srcDoc = useMemo(() => {
    // Find index.html
    const indexHtml = files.find(f => f.name === 'index.html');
    if (!indexHtml) {
      return `
        <body style="background: #111; color: #666; font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;">
          <div style="text-align: center;">
            <h3 style="margin-bottom: 8px; color: #888;">No index.html</h3>
            <p style="font-size: 14px;">Create an index.html file to see the preview.</p>
          </div>
        </body>
      `;
    }

    let content = indexHtml.content;

    // Inject CSS
    const cssFiles = files.filter(f => f.language === 'css');
    const styles = cssFiles.map(f => `<style>${f.content}</style>`).join('\n');
    
    if (content.includes('</head>')) {
      content = content.replace('</head>', `${styles}</head>`);
    } else {
      content = `${styles}${content}`;
    }
    
    // Inject JS
    const jsFiles = files.filter(f => f.language === 'javascript');
    const scripts = jsFiles.map(f => `<script>${f.content}</script>`).join('\n');
    
    if (content.includes('</body>')) {
      content = content.replace('</body>', `${scripts}</body>`);
    } else {
      content = `${content}${scripts}`;
    }

    // Replace relative links
    content = content.replace(/<link rel="stylesheet" href=".*?">/g, '');
    content = content.replace(/<script src=".*?"><\/script>/g, '');

    return content;
  }, [files, refreshTrigger]);

  return (
    <div className="w-full h-full bg-white relative group">
      <iframe
        title="preview"
        srcDoc={srcDoc}
        className="w-full h-full border-none bg-white"
        sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
      />
      <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        <span className="bg-black/50 text-white text-[10px] px-2 py-1 rounded backdrop-blur-md">
          Live Preview
        </span>
      </div>
    </div>
  );
};
import { File, Snippet } from './types';

export const INITIAL_FILES: File[] = [
  {
    id: 'index.html',
    name: 'index.html',
    language: 'html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <h1>Hello CodeSync!</h1>
    <p>Start editing to see magic happen.</p>
    <button id="btn">Click Me</button>
  </div>
  <script src="script.js"></script>
</body>
</html>`
  },
  {
    id: 'style.css',
    name: 'style.css',
    language: 'css',
    content: `body {
  font-family: system-ui, sans-serif;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  margin: 0;
  background: #f0f9ff;
  color: #0f172a;
}

.container {
  text-align: center;
  padding: 2rem;
  background: white;
  border-radius: 1rem;
  box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
}

button {
  background: #0ea5e9;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  cursor: pointer;
  margin-top: 1rem;
  font-weight: bold;
  transition: all 0.2s;
}

button:hover {
  background: #0284c7;
  transform: translateY(-2px);
}`
  },
  {
    id: 'script.js',
    name: 'script.js',
    language: 'javascript',
    content: `const btn = document.getElementById('btn');

btn.addEventListener('click', () => {
  const r = Math.floor(Math.random() * 255);
  const g = Math.floor(Math.random() * 255);
  const b = Math.floor(Math.random() * 255);
  document.body.style.backgroundColor = \`rgb(\${r}, \${g}, \${b})\`;
  btn.innerText = 'Wow! Color Changed!';
});`
  }
];

export const USER_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#f59e0b', // amber
  '#84cc16', // lime
  '#10b981', // emerald
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#d946ef', // fuchsia
  '#f43f5e', // rose
];

export const DEFAULT_SNIPPETS: Snippet[] = [
  { 
    id: '1', 
    name: 'Console Log', 
    trigger: 'clg', 
    content: 'console.log($1);', 
    language: 'javascript', 
    description: 'Log to console' 
  },
  { 
    id: '2', 
    name: 'HTML5 Boilerplate', 
    trigger: 'html5', 
    content: '<!DOCTYPE html>\n<html lang="en">\n<head>\n\t<meta charset="UTF-8">\n\t<meta name="viewport" content="width=device-width, initial-scale=1.0">\n\t<title>${1:Document}</title>\n</head>\n<body>\n\t$0\n</body>\n</html>', 
    language: 'html', 
    description: 'Basic HTML5 structure' 
  },
  { 
    id: '3', 
    name: 'Flex Center', 
    trigger: 'flexc', 
    content: 'display: flex;\njustify-content: center;\nalign-items: center;', 
    language: 'css', 
    description: 'Centering with Flexbox' 
  },
  {
    id: '4',
    name: 'Arrow Function',
    trigger: 'af',
    content: 'const ${1:name} = (${2:params}) => {\n\t$0\n};',
    language: 'javascript',
    description: 'Arrow function expression'
  }
];
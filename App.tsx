import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { AppState, File as CodeFile, User, ChatMessage, SyncEvent, Theme, CursorUpdate, TerminalLogEntry, Snippet } from './types';
import { INITIAL_FILES, USER_COLORS, DEFAULT_SNIPPETS } from './constants';
import { Editor } from './components/Editor';
import { Preview } from './components/Preview';
import { Chat } from './components/Chat';
import { Terminal } from './components/Terminal';
import { SnippetModal } from './components/SnippetModal';

// --- Toast Component ---
interface ToastProps {
  message: string;
  type: 'success' | 'error' | 'info';
  onClose: () => void;
}

const Toast: React.FC<ToastProps> = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColors = {
    success: 'bg-emerald-500',
    error: 'bg-red-500',
    info: 'bg-blue-500'
  };

  return (
    <div className={`fixed bottom-6 right-6 z-[60] flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg text-white transform transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 ${bgColors[type]}`}>
      {type === 'success' && <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>}
      {type === 'error' && <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>}
      {type === 'info' && <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
      <span className="font-medium text-sm">{message}</span>
    </div>
  );
};

// --- Icons ---
const FileIcon = ({ lang }: { lang: string }) => {
  const color = lang === 'html' ? 'text-orange-500' : lang === 'css' ? 'text-blue-500' : 'text-yellow-500';
  return (
    <svg className={`w-4 h-4 ${color} mr-2`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
};

// --- Random Name Generator Helpers ---
const ADJECTIVES = ['Happy', 'Cool', 'Silent', 'Fast', 'Smart', 'Quiet', 'Brave', 'Calm', 'Eager', 'Jolly', 'Kind', 'Lively', 'Nice', 'Proud', 'Silly', 'Witty'];
const ANIMALS = ['Tiger', 'Bear', 'Eagle', 'Wolf', 'Fox', 'Panda', 'Koala', 'Lion', 'Iguana', 'Shark', 'Whale', 'Hawk', 'Owl', 'Cat', 'Dog', 'Deer'];

const generateRandomName = () => {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  return `${adj} ${animal}`;
};

const App: React.FC = () => {
  // --- State ---
  const [appState, setAppState] = useState<AppState>(AppState.LOBBY);
  const [files, setFiles] = useState<CodeFile[]>(INITIAL_FILES);
  const [activeFileId, setActiveFileId] = useState<string>(INITIAL_FILES[0].id);
  const [theme, setTheme] = useState<Theme>('dark');
  const [roomCode, setRoomCode] = useState('');
  const [userName, setUserName] = useState(generateRandomName());
  
  // Lobby Specific State
  const [lobbyTab, setLobbyTab] = useState<'new' | 'join'>('new');
  
  // Persistence & Notifications
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [toasts, setToasts] = useState<Array<{id: string, message: string, type: 'success' | 'error' | 'info'}>>([]);
  
  // GitHub Integration State
  const [showGitHubModal, setShowGitHubModal] = useState(false);
  const [githubToken, setGithubToken] = useState('');
  const [githubDesc, setGithubDesc] = useState('');
  const [isGithubPublic, setIsGithubPublic] = useState(false);
  const [isSavingGithub, setIsSavingGithub] = useState(false);

  // Collaboration State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, CursorUpdate>>({});
  const [terminalLogs, setTerminalLogs] = useState<TerminalLogEntry[]>([
    { id: 'init', type: 'info', text: 'CodeSync Terminal v1.0.0', timestamp: Date.now() },
    { id: 'init2', type: 'info', text: 'Type "help" or "ls" to start.', timestamp: Date.now() }
  ]);
  const [isTerminalOpen, setIsTerminalOpen] = useState(true);
  
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [broadcastChannel, setBroadcastChannel] = useState<BroadcastChannel | null>(null);
  const [lastSync, setLastSync] = useState(Date.now());

  // Search & Navigation State
  const [sidebarTab, setSidebarTab] = useState<'explorer' | 'search' | 'snippets'>('explorer');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true); // Control visibility
  const [searchQuery, setSearchQuery] = useState('');
  const [isCaseSensitive, setIsCaseSensitive] = useState(false);
  const [isRegex, setIsRegex] = useState(false);
  const [lineToReveal, setLineToReveal] = useState<number | null>(null);

  // Snippets State
  const [snippets, setSnippets] = useState<Snippet[]>(() => {
    const saved = localStorage.getItem('codesync_snippets');
    return saved ? JSON.parse(saved) : DEFAULT_SNIPPETS;
  });
  const [showSnippetModal, setShowSnippetModal] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<Snippet | null>(null);

  // Mobile State
  const [mobileTab, setMobileTab] = useState<'code' | 'preview'>('code');


  // --- Helpers ---
  const getActiveFile = () => files.find(f => f.id === activeFileId) || null;

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = uuidv4();
    setToasts(prev => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const toggleSidebar = (tab?: 'explorer' | 'search' | 'snippets') => {
    if (tab) {
        if (sidebarTab === tab && isSidebarOpen) {
            setIsSidebarOpen(false);
        } else {
            setSidebarTab(tab);
            setIsSidebarOpen(true);
        }
    } else {
        setIsSidebarOpen(!isSidebarOpen);
    }
  };

  const handleFileSelect = (fileId: string) => {
      setActiveFileId(fileId);
      // On mobile, auto-close sidebar when file selected
      if (window.innerWidth < 768) {
          setIsSidebarOpen(false);
      }
  };

  // --- Persistence Logic ---
  const saveToStorage = useCallback((currentFiles: CodeFile[]) => {
    if (roomCode) {
      localStorage.setItem(`codesync_${roomCode}`, JSON.stringify(currentFiles));
      setLastSaved(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  }, [roomCode]);

  // Persist snippets when they change
  useEffect(() => {
    localStorage.setItem('codesync_snippets', JSON.stringify(snippets));
  }, [snippets]);

  // Auto-save effect
  useEffect(() => {
    if (appState === AppState.EDITOR && roomCode) {
      const timer = setTimeout(() => {
        saveToStorage(files);
      }, 2000); 
      return () => clearTimeout(timer);
    }
  }, [files, appState, roomCode, saveToStorage]);

  const manualSave = () => {
    saveToStorage(files);
    showToast("Project saved locally", "success");
  };

  const saveToGitHub = async () => {
    if (!githubToken) {
      showToast("Please enter a GitHub Personal Access Token", "error");
      return;
    }
    
    setIsSavingGithub(true);
    try {
      const filesPayload: Record<string, { content: string }> = {};
      files.forEach(f => {
        filesPayload[f.name] = { content: f.content };
      });

      const response = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          'Authorization': `token ${githubToken}`,
          'Accept': 'application/vnd.github+json',
        },
        body: JSON.stringify({
          description: githubDesc || `CodeSync Project - ${new Date().toLocaleString()}`,
          public: isGithubPublic,
          files: filesPayload
        })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || 'Failed to create Gist');
      }
      
      const data = await response.json();
      showToast("Gist created successfully!", "success");
      window.open(data.html_url, '_blank');
      setShowGitHubModal(false);
    } catch (error: any) {
      showToast(error.message || "Failed to save to GitHub", "error");
    } finally {
      setIsSavingGithub(false);
    }
  };

  // --- Collaboration Logic ---
  
  const handleSyncEvent = useCallback((event: SyncEvent) => {
    // If the event came from us (but logic should filter at source if possible, 
    // though BC doesn't loop back, so this check is mostly for safety if we manually dispatch)
    if (currentUser && event.senderId === currentUser.id) return;

    switch (event.type) {
      case 'FILE_UPDATE':
        setFiles(prev => prev.map(f => f.id === event.payload.id ? { ...f, content: event.payload.content } : f));
        setLastSync(Date.now());
        break;
      case 'FILE_CREATE':
        setFiles(prev => {
          if (prev.find(f => f.id === event.payload.id)) return prev;
          return [...prev, event.payload];
        });
        showToast(`File ${event.payload.name} created`, 'info');
        break;
      case 'CHAT_MESSAGE':
        setMessages(prev => {
          if (prev.find(m => m.id === event.payload.id)) return prev;
          return [...prev, event.payload];
        });
        break;
      case 'CURSOR_UPDATE':
        setRemoteCursors(prev => ({
          ...prev,
          [event.senderId]: event.payload
        }));
        break;
      case 'TERMINAL_UPDATE':
        setTerminalLogs(prev => [...prev, ...event.payload]);
        break;
      case 'USER_JOIN':
        setUsers(prev => {
          if (prev.find(u => u.id === event.payload.id)) return prev;
          showToast(`${event.payload.name} joined`, 'info');
          return [...prev, event.payload];
        });
        // Respond to new user with full sync
        if (currentUser && broadcastChannel) {
             broadcastChannel.postMessage({
                type: 'FULL_SYNC',
                payload: { files, users: [...users, currentUser] },
                senderId: currentUser.id
            } as SyncEvent);
        }
        break;
      case 'USER_LEAVE':
        setUsers(prev => {
            const user = prev.find(u => u.id === event.payload.userId);
            if (user) showToast(`${user.name} left`, 'info');
            return prev.filter(u => u.id !== event.payload.userId);
        });
        // Cleanup cursor
        setRemoteCursors(prev => {
          const next = { ...prev };
          delete next[event.payload.userId];
          return next;
        });
        break;
      case 'FULL_SYNC':
        // Only update if we are not the source (already checked)
        // Merge logic could be better, but replacing for now
        // We might want to keep our local changes if they are newer, but simplistic approach:
        // Assume full sync is authoritative or at least helpful
        if (event.payload.files) setFiles(event.payload.files);
        if (event.payload.users) {
          const incomingUsers = event.payload.users as User[];
          setUsers(prev => {
             const map = new Map();
             prev.forEach(u => map.set(u.id, u));
             incomingUsers.forEach(u => map.set(u.id, u));
             return Array.from(map.values());
          });
        }
        setLastSync(Date.now());
        break;
    }
  }, [currentUser, broadcastChannel, files, users]);

  const joinSession = (code: string, name: string) => {
    if (!code || !name) {
        showToast("Please enter both Name and Room Code", "error");
        return;
    }

    // Load from storage if available
    const savedData = localStorage.getItem(`codesync_${code}`);
    if (savedData) {
      try {
        const parsedFiles = JSON.parse(savedData);
        if (Array.isArray(parsedFiles)) {
          setFiles(parsedFiles);
          if (parsedFiles.length > 0) setActiveFileId(parsedFiles[0].id);
        }
      } catch (err) {
        console.error("Failed to load saved project", err);
      }
    }
    
    const user: User = {
      id: uuidv4(),
      name: name,
      color: USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)]
    };
    
    setCurrentUser(user);
    setUsers([user]);
    setRoomCode(code);
    setAppState(AppState.EDITOR);
  };

  // Initialize and manage BroadcastChannel
  useEffect(() => {
    if (appState === AppState.EDITOR && roomCode && currentUser) {
        const bc = new BroadcastChannel(`codesync_${roomCode}`);
        setBroadcastChannel(bc);
        
        // Announce join
        bc.postMessage({
            type: 'USER_JOIN',
            payload: currentUser,
            senderId: currentUser.id
        } as SyncEvent);

        // Request sync
        bc.postMessage({
            type: 'REQUEST_SYNC',
            payload: null,
            senderId: currentUser.id
        } as SyncEvent);

        return () => {
            bc.close();
            setBroadcastChannel(null);
        };
    }
  }, [appState, roomCode, currentUser]);

  // Keep onmessage handler updated with latest state/closures
  useEffect(() => {
    if (broadcastChannel) {
        broadcastChannel.onmessage = (event) => {
            handleSyncEvent(event.data);
        };
    }
  }, [broadcastChannel, handleSyncEvent]);


  const leaveRoom = () => {
    if (broadcastChannel && currentUser) {
      broadcastChannel.postMessage({
        type: 'USER_LEAVE',
        payload: { userId: currentUser.id },
        senderId: currentUser.id
      } as SyncEvent);
      // bc cleanup handled by useEffect when appState changes or unmount
    }
    // Save before leaving
    saveToStorage(files);
    
    setCurrentUser(null);
    setAppState(AppState.LOBBY);
    setFiles(INITIAL_FILES);
    setMessages([]);
    setUsers([]);
    setRemoteCursors({});
    setRoomCode('');
    showToast("Left session", "info");
  };


  // --- Actions ---

  const updateFileContent = (newContent: string) => {
    // Optimistic update
    setFiles(prev => prev.map(f => f.id === activeFileId ? { ...f, content: newContent } : f));
    setLastSync(Date.now()); // Trigger preview refresh

    if (currentUser && broadcastChannel) {
      broadcastChannel.postMessage({
        type: 'FILE_UPDATE',
        payload: { id: activeFileId, content: newContent },
        senderId: currentUser.id
      } as SyncEvent);
    }
  };

  const handleCursorChange = (update: Omit<CursorUpdate, 'userId' | 'userName' | 'userColor'>) => {
    if (currentUser && broadcastChannel) {
      const fullUpdate: CursorUpdate = {
        ...update,
        userId: currentUser.id,
        userName: currentUser.name,
        userColor: currentUser.color
      };
      
      broadcastChannel.postMessage({
        type: 'CURSOR_UPDATE',
        payload: fullUpdate,
        senderId: currentUser.id
      } as SyncEvent);
    }
  };

  const sendMessage = (text: string) => {
    if (!currentUser) return;
    
    const msg: ChatMessage = {
      id: uuidv4(),
      userId: currentUser.id,
      userName: currentUser.name,
      text,
      timestamp: Date.now()
    };
    
    setMessages(prev => [...prev, msg]);
    
    if (broadcastChannel) {
      broadcastChannel.postMessage({
        type: 'CHAT_MESSAGE',
        payload: msg,
        senderId: currentUser.id
      } as SyncEvent);
    }
  };

  const handleTerminalCommand = (command: string, newLogs: TerminalLogEntry[]) => {
    setTerminalLogs(prev => [...prev, ...newLogs]);

    if (currentUser && broadcastChannel) {
      broadcastChannel.postMessage({
        type: 'TERMINAL_UPDATE',
        payload: newLogs,
        senderId: currentUser.id
      } as SyncEvent);
    }
  };

  const createNewFile = () => {
    const name = prompt("Enter file name (e.g., component.js, styles/main.css)");
    if (!name) return;
    
    const ext = name.split('.').pop()?.toLowerCase();
    let lang: CodeFile['language'] = 'javascript';
    if (ext === 'html') lang = 'html';
    if (ext === 'css') lang = 'css';
    
    const newFile: CodeFile = {
      id: uuidv4(),
      name,
      language: lang,
      content: ''
    };
    
    setFiles(prev => [...prev, newFile]);
    setActiveFileId(newFile.id);
    showToast(`Created ${name}`, 'success');
    
    if (broadcastChannel && currentUser) {
      broadcastChannel.postMessage({
        type: 'FILE_CREATE',
        payload: newFile,
        senderId: currentUser.id
      } as SyncEvent);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      Array.from(e.target.files).forEach(file => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const content = ev.target?.result as string;
          const ext = file.name.split('.').pop()?.toLowerCase();
          let lang: CodeFile['language'] = 'javascript';
          if (ext === 'html') lang = 'html';
          if (ext === 'css') lang = 'css';
          
          const newFile: CodeFile = {
            id: uuidv4(),
            name: file.name,
            language: lang,
            content
          };
          
          setFiles(prev => [...prev, newFile]);
          
          if (broadcastChannel && currentUser) {
            broadcastChannel.postMessage({
              type: 'FILE_CREATE',
              payload: newFile,
              senderId: currentUser.id
            } as SyncEvent);
          }
          showToast(`Uploaded ${file.name}`, 'success');
        };
        reader.readAsText(file);
      });
    }
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // --- Snippet Actions ---
  const handleSaveSnippet = (snippetData: Omit<Snippet, 'id'>) => {
    if (editingSnippet) {
      setSnippets(prev => prev.map(s => s.id === editingSnippet.id ? { ...snippetData, id: editingSnippet.id } : s));
      showToast('Snippet updated', 'success');
    } else {
      const newSnippet = { ...snippetData, id: uuidv4() };
      setSnippets(prev => [...prev, newSnippet]);
      showToast('Snippet created', 'success');
    }
    setEditingSnippet(null);
  };

  const handleDeleteSnippet = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this snippet?')) {
      setSnippets(prev => prev.filter(s => s.id !== id));
      showToast('Snippet deleted', 'info');
    }
  };

  const handleEditSnippet = (snippet: Snippet) => {
    setEditingSnippet(snippet);
    setShowSnippetModal(true);
  };


  // --- Search Logic ---
  const searchResults = useMemo(() => {
    if (!searchQuery) return [];
    
    let regex: RegExp;
    try {
        const flags = isCaseSensitive ? 'g' : 'gi';
        regex = isRegex 
            ? new RegExp(searchQuery, flags) 
            : new RegExp(searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
    } catch (e) {
        return [];
    }

    const results: { fileId: string; fileName: string; line: number; content: string }[] = [];

    files.forEach(file => {
        const lines = file.content.split('\n');
        lines.forEach((line, i) => {
            if (regex.test(line)) {
                results.push({
                    fileId: file.id,
                    fileName: file.name,
                    line: i + 1,
                    content: line.trim()
                });
            }
            if (regex.global) regex.lastIndex = 0;
        });
    });
    return results;
  }, [files, searchQuery, isCaseSensitive, isRegex]);

  const handleSearchResultClick = (fileId: string, line: number) => {
      setActiveFileId(fileId);
      setLineToReveal(line);
      if (window.innerWidth < 768) {
          setIsSidebarOpen(false); // Close sidebar on mobile
          setMobileTab('code'); // Switch to editor view
      }
      setTimeout(() => setLineToReveal(null), 100); 
  };


  // --- Lobby Helpers ---

  const handleCreateNewRoom = () => {
      // Generate a random 6-character code
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let result = '';
      for (let i = 0; i < 6; i++) {
          result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      joinSession(result, userName);
  };

  const regenerateName = () => {
      setUserName(generateRandomName());
  };


  // --- Render ---

  return (
    <div className={`min-h-screen font-sans selection:bg-primary-500 selection:text-white transition-colors duration-500 ease-in-out ${theme === 'dark' ? 'bg-[#050505] text-white' : 'bg-gray-50 text-gray-900'}`}>
      
      {/* Toast Container */}
      {toasts.map(toast => (
          <Toast key={toast.id} message={toast.message} type={toast.type} onClose={() => removeToast(toast.id)} />
      ))}

      {/* Snippet Modal */}
      <SnippetModal 
        isOpen={showSnippetModal} 
        onClose={() => { setShowSnippetModal(false); setEditingSnippet(null); }}
        onSave={handleSaveSnippet}
        initialData={editingSnippet}
      />

      {/* GitHub Modal */}
      {showGitHubModal && (
         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out] p-4">
            <div className="w-full max-w-md bg-white dark:bg-[#121215] rounded-2xl p-6 shadow-2xl border border-gray-200 dark:border-white/10 relative transform transition-all">
               <button onClick={() => setShowGitHubModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
               </button>
               <h3 className="text-xl font-bold mb-1 text-gray-900 dark:text-white">Save to GitHub</h3>
               <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Export your project as a GitHub Gist.</p>
               
               <div className="space-y-4">
                  <div>
                     <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Personal Access Token</label>
                     <input 
                        type="password" 
                        value={githubToken} 
                        onChange={(e) => setGithubToken(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-[#1a1a1e] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                        placeholder="ghp_xxxxxxxxxxxx"
                     />
                  </div>
                  {/* ... other GitHub inputs ... */}
                  <button 
                     onClick={saveToGitHub} 
                     disabled={isSavingGithub}
                     className="w-full mt-2 bg-gray-900 dark:bg-white text-white dark:text-black font-bold py-3 rounded-xl hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg"
                  >
                     {isSavingGithub ? "Saving..." : "GitHub"}
                  </button>
               </div>
            </div>
         </div>
      )}

      {appState === AppState.LOBBY ? (
         <div className="relative z-10">
             {/* Navbar */}
             <nav className="flex items-center justify-between px-6 py-6 max-w-7xl mx-auto w-full relative z-20">
                <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-accent-pink flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-primary-500/20">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
                   </div>
                   <span className="font-bold text-2xl tracking-tight text-gray-900 dark:text-white">CodeSync</span>
                </div>
                {/* ... lobby nav items ... */}
                <div className="flex items-center gap-4">
                  <button onClick={toggleTheme} className="p-2.5 rounded-full text-gray-500 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-white/10 transition-colors">
                      {theme === 'dark' ? '☀️' : '🌙'}
                  </button>
                </div>
             </nav>
             {/* ... lobby content ... */}
             <div className="flex flex-col items-center justify-center pt-20 pb-12 px-4 text-center z-10 relative">
                 <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-[1.1] text-gray-900 dark:text-white drop-shadow-sm">
                   Code together,<br />
                   <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-600 to-pink-500 dark:from-[#8b5cf6] dark:to-[#ec4899]">in perfect sync.</span>
                </h1>
                
                <div className="w-full max-w-md bg-white dark:bg-[#0e0e11] rounded-2xl border border-gray-200 dark:border-white/10 p-2 shadow-2xl backdrop-blur-sm relative overflow-hidden transition-all duration-300 hover:shadow-primary-500/10 dark:hover:shadow-primary-500/10">
                   {/* Gradient Glow */}
                   <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[1px] bg-gradient-to-r from-transparent via-primary-500 to-transparent opacity-50"></div>
                   
                   {/* Lobby Tabs */}
                   <div className="grid grid-cols-2 gap-1 p-1.5 bg-gray-100 dark:bg-black/20 rounded-xl mb-6">
                      <button onClick={() => setLobbyTab('new')} className={`py-3 text-sm font-bold rounded-lg transition-all duration-200 ${lobbyTab === 'new' ? 'bg-white dark:bg-[#1f1f23] text-gray-900 dark:text-white shadow-sm ring-1 ring-gray-200 dark:ring-white/5' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/5'}`}>New Session</button>
                      <button onClick={() => setLobbyTab('join')} className={`py-3 text-sm font-bold rounded-lg transition-all duration-200 ${lobbyTab === 'join' ? 'bg-white dark:bg-[#1f1f23] text-gray-900 dark:text-white shadow-sm ring-1 ring-gray-200 dark:ring-white/5' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/5'}`}>Join Session</button>
                   </div>
                   
                   {/* Form */}
                   <div className="px-4 pb-4 space-y-5">
                      <div className="space-y-1.5 text-left">
                         <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Display Name</label>
                         <div className="relative">
                            <input type="text" value={userName} onChange={(e) => setUserName(e.target.value)} className="w-full bg-gray-50 dark:bg-[#18181b] border border-gray-200 dark:border-white/5 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-primary-500/50 focus:border-primary-500/50 transition-all text-sm font-medium" placeholder="Enter your name" />
                            <button onClick={regenerateName} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary-500 transition-colors p-1"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg></button>
                         </div>
                      </div>
                      {lobbyTab === 'join' && (
                         <div className="space-y-1.5 text-left animate-[fadeIn_0.2s_ease-out]">
                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Room Code</label>
                            <input type="text" value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} className="w-full bg-gray-50 dark:bg-[#18181b] border border-gray-200 dark:border-white/5 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white font-mono tracking-wider uppercase font-medium" placeholder="Enter 6-digit code" maxLength={6} />
                         </div>
                      )}
                      <button onClick={() => lobbyTab === 'new' ? handleCreateNewRoom() : joinSession(roomCode, userName)} className="w-full bg-gradient-to-r from-primary-600 to-accent-pink hover:from-primary-500 hover:to-accent-pink/90 text-white font-bold py-4 rounded-xl shadow-[0_4px_14px_0_rgba(139,92,246,0.39)] transition-all flex items-center justify-center gap-2 mt-2">
                         {lobbyTab === 'new' ? 'Start Coding' : 'Join Room'}
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                      </button>
                   </div>
                </div>
             </div>
         </div>
      ) : (
        // EDITOR MODE
        <div className="h-screen flex flex-col overflow-hidden relative font-sans transition-colors duration-300">
          
          {/* Header */}
          <header className="h-16 flex items-center justify-between px-4 md:px-6 z-30 bg-white/80 dark:bg-[#0B0E14]/80 backdrop-blur-md border-b border-gray-200 dark:border-white/5 transition-colors duration-300">
             {/* ... header content ... */}
            <div className="flex items-center gap-6">
               <h1 className="font-bold text-xl md:text-2xl tracking-tighter flex items-center gap-2 text-gray-900 dark:text-white cursor-pointer hover:opacity-80 transition-opacity" onClick={() => { if(confirm("Go back to home? Unsaved changes may be lost.")) setAppState(AppState.LOBBY) }}>
                 <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-600 to-accent-pink flex items-center justify-center text-white font-bold text-sm shadow-md">
                      &lt;/&gt;
                 </div>
                 <span className="hidden sm:inline">CodeSync</span>
               </h1>
               <div className="hidden sm:flex bg-gray-100 dark:bg-white/5 px-4 py-1.5 rounded-full border border-gray-200 dark:border-white/10 items-center gap-3">
                 <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_10px_#22c55e]"></span>
                 <span className="font-mono text-sm font-bold tracking-widest text-gray-600 dark:text-gray-300 select-all">{roomCode}</span>
               </div>
               <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-gray-500">
                 {lastSaved ? <span>Saved {lastSaved}</span> : <span>Unsaved</span>}
               </div>
            </div>

            <div className="flex items-center gap-3 md:gap-4 overflow-x-auto no-scrollbar ml-4">
               {/* User Avatars */}
              <div className="flex -space-x-3 flex-shrink-0">
                {users.slice(0, 4).map((u, i) => (
                  <div 
                    key={u.id} 
                    className="w-9 h-9 rounded-full border-2 border-white dark:border-[#0B0E14] flex items-center justify-center text-xs font-bold text-white shadow-sm transform cursor-help"
                    style={{ backgroundColor: u.color, zIndex: 10 - i }}
                    title={u.name}
                  >
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                ))}
                {users.length > 4 && (
                    <div className="w-9 h-9 rounded-full border-2 border-white dark:border-[#0B0E14] flex items-center justify-center text-xs font-bold bg-gray-500 text-white z-0">
                        +{users.length - 4}
                    </div>
                )}
              </div>
              <div className="h-8 w-[1px] bg-gray-200 dark:bg-white/10 mx-1 md:mx-2 flex-shrink-0"></div>
              
              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-shrink-0">
                 <button onClick={manualSave} className="h-9 px-4 rounded-lg bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/10 text-gray-700 dark:text-gray-200 text-sm font-semibold transition-all shadow-sm flex items-center gap-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg><span className="hidden lg:inline">Save</span></button>
                 <button onClick={() => setShowGitHubModal(true)} className="h-9 px-4 rounded-lg bg-gray-900 dark:bg-white text-white dark:text-black text-sm font-semibold transition-all shadow-sm flex items-center gap-2 border border-transparent"><svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.418 22 12c0-5.523-4.477-10-10-10z" /></svg><span className="hidden lg:inline">GitHub</span></button>
                 <button onClick={() => setIsTerminalOpen(!isTerminalOpen)} className={`h-9 px-4 rounded-lg border text-sm font-semibold transition-all shadow-sm flex items-center gap-2 ${isTerminalOpen ? 'bg-black text-white border-black dark:bg-white dark:text-black' : 'bg-white dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/10'}`}><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg><span className="hidden lg:inline">Terminal</span></button>
              </div>
              <div className="h-6 w-[1px] bg-gray-200 dark:bg-white/10 mx-1 flex-shrink-0"></div>
              
              <button onClick={toggleTheme} className="h-9 w-9 flex-shrink-0 flex items-center justify-center rounded-lg transition-all bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white border border-gray-200 dark:border-white/5">{theme === 'dark' ? '☀️' : '🌙'}</button>
              <button onClick={() => setIsChatOpen(!isChatOpen)} className={`h-9 w-9 flex-shrink-0 flex items-center justify-center rounded-lg transition-all border relative ${isChatOpen ? 'bg-primary-50 border-primary-200 text-primary-600 dark:bg-primary-500/20 dark:border-primary-500/30 dark:text-primary-400' : 'bg-gray-50 hover:bg-gray-100 border-gray-200 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/5 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>{messages.length > 0 && !isChatOpen && (<span className="absolute top-0.5 right-0.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-[#0B0E14]"></span>)}</button>
              <button onClick={leaveRoom} className="h-9 px-3 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-500 border border-red-200 dark:border-red-500/20 text-sm font-semibold transition-all flex items-center gap-2 flex-shrink-0"><span className="hidden lg:inline">Leave</span><svg className="w-5 h-5 lg:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg></button>
            </div>
          </header>

          {/* Mobile Tabs */}
          <div className="md:hidden flex border-b border-gray-200 dark:border-white/5 bg-gray-50 dark:bg-[#0f131a]">
             <button 
                onClick={() => setMobileTab('code')}
                className={`flex-1 py-3 text-sm font-semibold transition-colors ${mobileTab === 'code' ? 'text-primary-600 dark:text-white border-b-2 border-primary-500' : 'text-gray-500 dark:text-gray-400'}`}
             >
                Code
             </button>
             <button 
                onClick={() => setMobileTab('preview')}
                className={`flex-1 py-3 text-sm font-semibold transition-colors ${mobileTab === 'preview' ? 'text-primary-600 dark:text-white border-b-2 border-primary-500' : 'text-gray-500 dark:text-gray-400'}`}
             >
                Preview
             </button>
          </div>

          {/* Main Layout */}
          <main className="flex-grow flex overflow-hidden relative z-10">
            
            {/* Activity Bar */}
            <nav className="w-12 flex-shrink-0 bg-gray-100 dark:bg-[#18181b] border-r border-gray-200 dark:border-white/5 flex flex-col items-center py-4 gap-4 z-30">
               <button 
                  onClick={() => toggleSidebar('explorer')}
                  className={`p-2 rounded-lg transition-all ${sidebarTab === 'explorer' && isSidebarOpen ? 'text-primary-600 bg-white dark:bg-white/10 dark:text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                  title="Explorer"
               >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>
               </button>
               <button 
                  onClick={() => toggleSidebar('search')}
                  className={`p-2 rounded-lg transition-all ${sidebarTab === 'search' && isSidebarOpen ? 'text-primary-600 bg-white dark:bg-white/10 dark:text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                  title="Search"
               >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
               </button>
               <button 
                  onClick={() => toggleSidebar('snippets')}
                  className={`p-2 rounded-lg transition-all ${sidebarTab === 'snippets' && isSidebarOpen ? 'text-primary-600 bg-white dark:bg-white/10 dark:text-white shadow-sm' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                  title="Snippets"
               >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
               </button>
            </nav>

            {/* Sidebar Panel */}
            <aside 
                className={`flex-shrink-0 bg-gray-50 dark:bg-[#0f131a] border-r border-gray-200 dark:border-white/5 flex flex-col transition-all duration-300 z-20 
                absolute top-0 bottom-0 left-12 md:static md:left-auto shadow-2xl md:shadow-none w-64
                ${isSidebarOpen ? 'translate-x-0' : '-translate-x-[150%] md:-translate-x-full md:w-0 md:opacity-0 md:overflow-hidden'}`}
            >
              
              {sidebarTab === 'explorer' && (
                <>
                  <div className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-white/5">
                     <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Explorer</span>
                     <div className="flex gap-1">
                       <button onClick={() => fileInputRef.current?.click()} className="p-1 rounded hover:bg-gray-200 dark:hover:bg-white/10 text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors" title="Upload File">
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                       </button>
                       <button onClick={createNewFile} className="p-1 rounded hover:bg-gray-200 dark:hover:bg-white/10 text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors" title="New File">
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                       </button>
                     </div>
                     <input type="file" ref={fileInputRef} className="hidden" multiple onChange={handleFileUpload} />
                  </div>
                  <div className="flex-grow overflow-y-auto py-2">
                     {files.map(file => (
                       <div 
                         key={file.id}
                         onClick={() => handleFileSelect(file.id)}
                         className={`group flex items-center px-4 py-2 text-sm cursor-pointer transition-all border-l-2
                           ${activeFileId === file.id 
                             ? 'bg-white dark:bg-white/5 border-primary-500 text-primary-600 dark:text-white font-medium shadow-sm' 
                             : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5'}`}
                       >
                         <FileIcon lang={file.language} />
                         <span className="truncate group-hover:translate-x-1 transition-transform">{file.name}</span>
                       </div>
                     ))}
                  </div>
                </>
              )}
              
              {sidebarTab === 'search' && (
                <div className="flex flex-col h-full">
                   <div className="p-4 border-b border-gray-200 dark:border-white/5">
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-widest block mb-3">Search</span>
                      <div className="relative">
                         <input 
                            type="text" 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search"
                            className="w-full bg-white dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-md px-3 py-1.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-primary-500"
                         />
                         <div className="flex mt-2 gap-1">
                            <button 
                              onClick={() => setIsCaseSensitive(!isCaseSensitive)}
                              className={`px-2 py-0.5 text-xs rounded border ${isCaseSensitive ? 'bg-primary-100 dark:bg-primary-900/30 border-primary-500 text-primary-600 dark:text-primary-400' : 'bg-transparent border-transparent text-gray-500 hover:bg-gray-200 dark:hover:bg-white/5'}`}
                              title="Match Case"
                            >Aa</button>
                            <button 
                              onClick={() => setIsRegex(!isRegex)}
                              className={`px-2 py-0.5 text-xs rounded border ${isRegex ? 'bg-primary-100 dark:bg-primary-900/30 border-primary-500 text-primary-600 dark:text-primary-400' : 'bg-transparent border-transparent text-gray-500 hover:bg-gray-200 dark:hover:bg-white/5'}`}
                              title="Use Regular Expression"
                            >.*</button>
                         </div>
                      </div>
                   </div>
                   <div className="flex-grow overflow-y-auto">
                      {searchQuery && searchResults.length === 0 && (
                          <div className="p-4 text-center text-xs text-gray-400">No results found.</div>
                      )}
                      {searchResults.map((result, index) => (
                          <div 
                             key={`${result.fileId}-${result.line}-${index}`}
                             onClick={() => handleSearchResultClick(result.fileId, result.line)}
                             className="group flex flex-col px-4 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-white/5 border-l-2 border-transparent hover:border-gray-300 dark:hover:border-gray-600"
                          >
                             <div className="flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300">
                                <FileIcon lang={files.find(f => f.id === result.fileId)?.language || 'txt'} />
                                <span className="truncate">{result.fileName}</span>
                             </div>
                             <div className="ml-6 mt-1 text-xs text-gray-500 dark:text-gray-400 font-mono truncate bg-gray-50 dark:bg-black/20 p-1 rounded">
                                <span className="text-gray-400 mr-2">{result.line}:</span>
                                {result.content}
                             </div>
                          </div>
                      ))}
                   </div>
                </div>
              )}

              {sidebarTab === 'snippets' && (
                  <div className="flex flex-col h-full">
                     <div className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-white/5">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Snippets</span>
                        <button 
                           onClick={() => { setEditingSnippet(null); setShowSnippetModal(true); }}
                           className="p-1 rounded hover:bg-gray-200 dark:hover:bg-white/10 text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors"
                           title="Add Snippet"
                        >
                           <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                        </button>
                     </div>
                     <div className="flex-grow overflow-y-auto py-2">
                        {snippets.length === 0 && (
                           <div className="p-4 text-center text-xs text-gray-400 opacity-60">
                              No snippets yet. <br/> Click + to create one.
                           </div>
                        )}
                        {snippets.map((snippet) => (
                           <div 
                              key={snippet.id}
                              onClick={() => handleEditSnippet(snippet)}
                              className="group flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-100 dark:hover:bg-white/5 border-l-2 border-transparent hover:border-primary-500 transition-all"
                           >
                              <div className="flex flex-col overflow-hidden">
                                 <span className="text-sm font-medium text-gray-700 dark:text-gray-200 truncate">{snippet.name}</span>
                                 <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[10px] font-mono text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-1 rounded">{snippet.trigger}</span>
                                    <span className="text-[10px] text-gray-400 capitalize">{snippet.language}</span>
                                 </div>
                              </div>
                              <button 
                                 onClick={(e) => handleDeleteSnippet(snippet.id, e)}
                                 className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-all"
                                 title="Delete Snippet"
                              >
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                              </button>
                           </div>
                        ))}
                     </div>
                  </div>
              )}
            </aside>

            {/* Center Area: Split (Editor+Terminal) and Preview */}
            <div className="flex-grow flex flex-col md:flex-row h-full overflow-hidden relative">
              
              {/* Left Column: Editor + Terminal */}
              <div className={`${mobileTab === 'code' ? 'flex' : 'hidden'} md:flex flex-1 h-full flex-col border-r border-gray-200 dark:border-white/5 relative bg-white dark:bg-[#0d1117] transition-colors duration-300`}>
                 
                 {/* Editor (Flex grow to fill space above terminal) */}
                 <div className="flex-grow relative h-1/2">
                    <Editor 
                      activeFile={getActiveFile()} 
                      onUpdate={updateFileContent}
                      theme={theme}
                      onCursorChange={handleCursorChange}
                      remoteCursors={remoteCursors}
                      currentUserId={currentUser?.id}
                      lineNumberToReveal={lineToReveal}
                      snippets={snippets}
                    />
                 </div>
                 
                 {/* Terminal Panel */}
                 <Terminal 
                   isOpen={isTerminalOpen} 
                   onClose={() => setIsTerminalOpen(false)}
                   logs={terminalLogs}
                   onCommand={handleTerminalCommand}
                   files={files}
                   userName={currentUser?.name || 'user'}
                 />

              </div>

              {/* Preview Pane */}
              <div className={`${mobileTab === 'preview' ? 'flex' : 'hidden'} md:flex flex-1 h-full md:h-full bg-white relative`}>
                <Preview files={files} refreshTrigger={lastSync} />
              </div>
            </div>

            {/* Floating Chat Panel */}
            <Chat 
              messages={messages} 
              currentUserId={currentUser?.id || ''}
              onSendMessage={sendMessage}
              isOpen={isChatOpen}
              onClose={() => setIsChatOpen(false)}
            />
          </main>
        </div>
      )}
    </div>
  );
};

export default App;
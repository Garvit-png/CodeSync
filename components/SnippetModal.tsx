import React, { useState, useEffect } from 'react';
import { Snippet } from '../types';

interface SnippetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (snippet: Omit<Snippet, 'id'>) => void;
  initialData?: Snippet | null;
}

export const SnippetModal: React.FC<SnippetModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('');
  const [language, setLanguage] = useState<'javascript' | 'html' | 'css' | 'all'>('all');
  const [content, setContent] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setTrigger(initialData.trigger);
      setLanguage(initialData.language);
      setContent(initialData.content);
      setDescription(initialData.description || '');
    } else {
      setName('');
      setTrigger('');
      setLanguage('all');
      setContent('');
      setDescription('');
    }
  }, [initialData, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ name, trigger, language, content, description });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 p-4">
      <div className="w-full max-w-lg bg-white dark:bg-[#1e1e1e] rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden transform transition-all">
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#252526]">
           <h3 className="font-bold text-gray-900 dark:text-white text-lg">{initialData ? 'Edit Snippet' : 'New Snippet'}</h3>
           <button onClick={onClose} className="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
           </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
           {/* Inputs */}
           <div className="grid grid-cols-2 gap-4">
              <div>
                 <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Name</label>
                 <input required type="text" value={name} onChange={e => setName(e.target.value)} className="w-full bg-gray-100 dark:bg-[#2d2d2d] border-none rounded-lg p-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none transition-shadow" placeholder="e.g. Console Log" />
              </div>
              <div>
                 <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Trigger</label>
                 <input required type="text" value={trigger} onChange={e => setTrigger(e.target.value)} className="w-full bg-gray-100 dark:bg-[#2d2d2d] border-none rounded-lg p-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 font-mono outline-none transition-shadow" placeholder="e.g. clg" />
              </div>
           </div>
           
           <div className="grid grid-cols-2 gap-4">
               <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Language</label>
                  <select value={language} onChange={e => setLanguage(e.target.value as any)} className="w-full bg-gray-100 dark:bg-[#2d2d2d] border-none rounded-lg p-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none transition-shadow">
                      <option value="all">All</option>
                      <option value="javascript">JavaScript</option>
                      <option value="html">HTML</option>
                      <option value="css">CSS</option>
                  </select>
               </div>
               <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Description</label>
                  <input type="text" value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-gray-100 dark:bg-[#2d2d2d] border-none rounded-lg p-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none transition-shadow" placeholder="Optional" />
               </div>
           </div>

           <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Snippet Content</label>
              <textarea required value={content} onChange={e => setContent(e.target.value)} className="w-full h-32 bg-gray-100 dark:bg-[#2d2d2d] border-none rounded-lg p-2.5 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 font-mono outline-none transition-shadow resize-none" placeholder="console.log($1);" />
              <p className="text-[10px] text-gray-400 mt-1">Use $1, $2 for tab stops, $0 for final cursor position.</p>
           </div>

           <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2d2d2d] rounded-lg transition-colors">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors shadow-lg shadow-primary-500/30">Save Snippet</button>
           </div>
        </form>
      </div>
    </div>
  );
};
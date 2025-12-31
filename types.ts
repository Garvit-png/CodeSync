export interface File {
  id: string;
  name: string;
  language: 'html' | 'css' | 'javascript';
  content: string;
}

export interface User {
  id: string;
  name: string;
  color: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: number;
}

export enum AppState {
  LOBBY = 'LOBBY',
  EDITOR = 'EDITOR',
}

export type Theme = 'light' | 'dark';

export interface CursorPosition {
  lineNumber: number;
  column: number;
}

export interface CursorSelection {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
}

export interface CursorUpdate {
  userId: string;
  userName: string;
  userColor: string;
  fileId: string;
  position: CursorPosition;
  selection: CursorSelection;
}

export interface TerminalLogEntry {
  id: string;
  type: 'command' | 'output' | 'error' | 'info' | 'success';
  text: string;
  timestamp: number;
  userName?: string;
}

export interface SyncEvent {
  type: 'FILE_UPDATE' | 'FILE_CREATE' | 'FILE_DELETE' | 'CHAT_MESSAGE' | 'USER_JOIN' | 'USER_LEAVE' | 'REQUEST_SYNC' | 'FULL_SYNC' | 'CURSOR_UPDATE' | 'TERMINAL_UPDATE';
  payload: any;
  senderId: string;
}

export interface Snippet {
  id: string;
  name: string;
  description?: string;
  trigger: string;
  content: string;
  language: 'html' | 'css' | 'javascript' | 'all';
}
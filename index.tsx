import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// Suppress benign ResizeObserver errors commonly caused by Monaco Editor layout calculations
// These errors indicate the browser loop limit was hit during resize but are generally harmless
const resizeObserverLoopErr = 'ResizeObserver loop completed with undelivered notifications.';
const resizeObserverLoopLimitErr = 'ResizeObserver loop limit exceeded';

window.addEventListener('error', (e) => {
  if (e.message === resizeObserverLoopErr || e.message === resizeObserverLoopLimitErr) {
    e.stopImmediatePropagation();
  }
});

// Filter console errors to keep the development console clean
const originalConsoleError = console.error;
console.error = (...args) => {
  const msg = args[0];
  if (typeof msg === 'string' && (msg.includes(resizeObserverLoopErr) || msg.includes(resizeObserverLoopLimitErr))) {
    return;
  }
  originalConsoleError(...args);
};

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
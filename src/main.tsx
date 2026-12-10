import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// In proxied cloud development previews, Vite's dev-only HMR WebSocket may close
// without opening. Catch ONLY that specific dev HMR rejection so it never causes
// an unhandled promise rejection or disrupts app UI and API calls.
if (import.meta.env.DEV) {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message =
      typeof reason === 'string'
        ? reason
        : reason instanceof Error
          ? reason.message
          : typeof reason?.message === 'string'
            ? reason.message
            : '';

    if (
      message.includes('WebSocket closed without opened') ||
      message.includes('failed to connect to websocket')
    ) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

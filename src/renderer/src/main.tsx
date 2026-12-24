// Must stay first: it prepares hot reload in development without an inline script, which the page's
// security policy forbids. In the built app it is empty.
import '@vitejs/plugin-react/preamble';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/nunito';
import './styles/tokens.css';
import './styles/base.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ToastProvider } from './ui/Toasts';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);

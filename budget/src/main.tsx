import React from 'react';
import ReactDOM from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/hanken-grotesk/wght.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import App from './App';
import './index.css';
import { ThemeProvider } from './lib/theme';
import { CelebrationProvider } from './lib/celebration';
import { UIProvider } from './lib/ui';
import { bootstrapPlatform } from './platform';

bootstrapPlatform();

// MemoryRouter: the page lives in one local file inside DayBook, with no address bar.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <MemoryRouter>
        <UIProvider>
          <CelebrationProvider>
            <App />
          </CelebrationProvider>
        </UIProvider>
      </MemoryRouter>
    </ThemeProvider>
  </React.StrictMode>
);

import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '../editor/index.css';
import { I18nProvider } from '../shared/i18n';
import { PopupApp } from './PopupApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <PopupApp />
    </I18nProvider>
  </React.StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { isNativePlatform } from './utils/nativeBridge';

// Register offline-first Service Worker on Web/PWA (native APK serves bundled local assets directly)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !isNativePlatform()) {
  const updateSW = registerSW({
    immediate: true,
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent('bead-wizard-offline-ready'));
    },
    onNeedRefresh() {
      window.dispatchEvent(
        new CustomEvent('bead-wizard-update-ready', {
          detail: { updateSW },
        })
      );
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

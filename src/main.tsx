import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (import.meta.env.PROD) {
  const updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(() => {
            // Ignore transient offline/network update failures
          });
        }
      });
    },
    onNeedRefresh() {
      void updateSW(true);
    },
  });
} else if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const reg of registrations) {
        if (reg.active?.scriptURL.includes('dev-sw.js') || reg.installing?.scriptURL.includes('dev-sw.js') || reg.waiting?.scriptURL.includes('dev-sw.js')) {
          void reg.unregister();
        }
      }
    })
    .catch(() => {
      // Ignore in restricted iframe contexts
    });
}

createRoot(document.getElementById('root')!).render(<App />);

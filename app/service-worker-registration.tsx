'use client';

import { useEffect } from 'react';

export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('Não foi possível activar o modo PWA:', error);
    });
  }, []);

  return null;
}

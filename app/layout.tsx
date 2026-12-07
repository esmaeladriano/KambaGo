import type { Metadata, Viewport } from 'next';
import type { PropsWithChildren } from 'react';
import ServiceWorkerRegistration from './service-worker-registration';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'KambaGo — Vamos juntos',
    template: '%s | KambaGo',
  },
  description: 'Partilha o táxi em Luanda. Mais pessoas, menos custos.',
  applicationName: 'KambaGo',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/kambago-icon.png',
    apple: '/icons/kambago-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'KambaGo',
  },
};

export const viewport: Viewport = {
  themeColor: '#E53935',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="pt-AO">
      <body>
        <ServiceWorkerRegistration />
        {children}
      </body>
    </html>
  );
}

import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { DevPanel } from '@/components/dev/DevPanel';
import { AnnouncerProvider } from '@/components/ui/Announcer';
import { ToastProvider } from '@/components/ui/Toast';
import { ServicesProvider } from '@/services/react';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'SmartQ · Clifford University Cafeteria', template: '%s · SmartQ' },
  description: 'Join the Clifford University cafeteria queue from your phone and see how long is left.',
};

export const viewport: Viewport = {
  themeColor: '#121316',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG" className={inter.variable}>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only z-(--z-modal) rounded-md bg-primary px-4 py-2 text-fg-inverse focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to main content
        </a>
        <ServicesProvider>
          <AnnouncerProvider>
            <ToastProvider>
              {children}
              {process.env.NODE_ENV === 'development' ? (
                // It reads the pathname, which is runtime data on dynamic routes.
                <Suspense fallback={null}>
                  <DevPanel />
                </Suspense>
              ) : null}
            </ToastProvider>
          </AnnouncerProvider>
        </ServicesProvider>
      </body>
    </html>
  );
}

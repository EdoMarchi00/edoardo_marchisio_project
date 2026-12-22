import type { Metadata, Viewport } from 'next';
import { Big_Shoulders, Hanken_Grotesk } from 'next/font/google';
import { fixedOrigin } from '@/lib/server/origin';
import './globals.css';

// Each response carries its own script nonce (proxy.ts), so no page can be built ahead of time.
export const dynamic = 'force-dynamic';

const display = Big_Shoulders({ subsets: ['latin'], weight: '800', variable: '--display' });
const text = Hanken_Grotesk({ subsets: ['latin'], weight: ['400', '600'], variable: '--text' });

export const metadata: Metadata = {
  metadataBase: new URL(fixedOrigin || 'http://localhost:3000'),
  title: { default: 'Between Roofs: what your balcony can see tonight', template: '%s | Between Roofs' },
  description: 'Set the roofs around your balcony or window and get a short plan: what crosses your gap of sky tonight, when, and where to look.',
  applicationName: 'Between Roofs',
};
export const viewport: Viewport = { themeColor: '#1b1412', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'ResolveEye — Report problems. Track them until resolved.', template: '%s · ResolveEye' },
  description:
    'ResolveEye helps residents and customers of restaurants, hostels and PGs report problems with evidence, reach management and track every complaint until it is resolved.',
  openGraph: {
    title: 'ResolveEye',
    description: 'Problems deserve resolution, not just reviews.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#0b1530',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster position="top-right" richColors closeButton toastOptions={{ style: { fontFamily: 'var(--font-jakarta)' } }} />
      </body>
    </html>
  );
}

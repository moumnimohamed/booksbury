import type { Metadata } from 'next';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Booksbury · Flashcards',
  icons: { icon: '/booksbury-icon.png' },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Booksbury' },
  description: 'Study your Booksbury flashcards on the web.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

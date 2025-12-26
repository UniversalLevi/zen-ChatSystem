import type { Metadata } from 'next';
import './globals.css';
import { ClientProviders } from '@/components/providers/ClientProviders';
import { ConditionalFooter } from '@/components/layout/ConditionalFooter';

export const metadata: Metadata = {
  title: 'Apsox - Real-time Chat',
  description: 'A sophisticated platform for meaningful connections',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link 
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" 
          rel="stylesheet" 
        />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
      </head>
      <body className="antialiased">
        <ClientProviders>
          <div className="flex flex-col min-h-screen">
            <main className="flex-1">
              {children}
            </main>
            <ConditionalFooter />
          </div>
        </ClientProviders>
      </body>
    </html>
  );
}

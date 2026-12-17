import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { BossToaster } from '@/components/shared/boss-toast';

export const metadata: Metadata = {
  title: 'Boss Dealer Autos',
  description: 'Boss Dealer Autos vehicle and staff workspace',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}<BossToaster /></body>
    </html>
  );
}

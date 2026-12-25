import type { Metadata } from 'next';
import { Bricolage_Grotesque } from 'next/font/google';
import type { ReactNode } from 'react';
import '@tensorpass/aiconnect-react/styles.css';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--display' });

export const metadata: Metadata = {
  title: 'Haggle: your AI bargains for you',
  description: 'A shop with no fixed prices. Your own AI account does the bargaining, on your side of the table.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={display.variable}>
      <body>{children}</body>
    </html>
  );
}

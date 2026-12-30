import './globals.css';
import { Inter, Sora } from 'next/font/google';
import CognitoProvider from '@/components/CognitoProvider';
import AppProviders from '@/components/AppProviders';
import AppShell from '@/components/AppShell';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const sora = Sora({
  subsets: ['latin'],
  variable: '--font-sora',
  display: 'swap',
});

export const metadata = {
  title: 'AeroLink',
  description: 'A modern airline booking platform for flight search and travel management.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable}`}>
      <body>
        <CognitoProvider>
          <AppProviders>
            <AppShell>{children}</AppShell>
          </AppProviders>
        </CognitoProvider>
      </body>
    </html>
  );
}

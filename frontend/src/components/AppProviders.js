'use client';

import { Toaster } from 'react-hot-toast';

export default function AppProviders({ children }) {
  return (
    <>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            borderRadius: '16px',
            background: '#1a1a2e',
            color: '#ffffff',
          },
          success: {
            iconTheme: { primary: '#059669', secondary: '#ffffff' },
          },
          error: {
            iconTheme: { primary: '#ea580c', secondary: '#ffffff' },
          },
        }}
      />
    </>
  );
}

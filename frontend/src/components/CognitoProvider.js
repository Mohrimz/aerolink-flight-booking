'use client';

import { AuthProvider } from 'react-oidc-context';
import DemoAuthProvider from '@/components/DemoAuthProvider';
import { cognitoConfig, isDemoSignIn } from '@/lib/cognitoConfig';

const oidcConfig = {
  authority: cognitoConfig.authority,
  client_id: cognitoConfig.clientId,
  redirect_uri: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  response_type: 'code',
  scope: cognitoConfig.scope,
};

export default function CognitoProvider({ children }) {
  if (isDemoSignIn) return <DemoAuthProvider>{children}</DemoAuthProvider>;
  return <AuthProvider {...oidcConfig}>{children}</AuthProvider>;
}

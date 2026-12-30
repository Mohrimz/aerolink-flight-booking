'use client';

import { AuthProvider } from 'react-oidc-context';
import { cognitoConfig } from '@/lib/cognitoConfig';

const oidcConfig = {
  authority: cognitoConfig.authority,
  client_id: cognitoConfig.clientId,
  redirect_uri: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  response_type: 'code',
  scope: cognitoConfig.scope,
};

export default function CognitoProvider({ children }) {
  return <AuthProvider {...oidcConfig}>{children}</AuthProvider>;
}

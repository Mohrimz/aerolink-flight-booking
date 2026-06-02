'use client';

import { AuthProvider } from 'react-oidc-context';

const cognitoAuthConfig = {
  authority: 'https://cognito-idp.eu-north-1.amazonaws.com/<COGNITO_USER_POOL_ID>',
  client_id: '<COGNITO_CLIENT_ID>',
  redirect_uri: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  response_type: 'code',
  scope: 'openid email profile',
};

export default function CognitoProvider({ children }) {
  return <AuthProvider {...cognitoAuthConfig}>{children}</AuthProvider>;
}

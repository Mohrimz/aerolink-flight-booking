// Amazon Cognito (OIDC) settings, injected at build time through NEXT_PUBLIC_* variables.
// See frontend/.env.example for the expected values.

const region = process.env.NEXT_PUBLIC_COGNITO_REGION || 'eu-north-1';
const userPoolId = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID || '';

export const cognitoConfig = {
  authority: `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`,
  clientId: process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID || '',
  // Hosted UI domain, e.g. https://<prefix>.auth.<region>.amazoncognito.com
  domain: process.env.NEXT_PUBLIC_COGNITO_DOMAIN || '',
  scope: 'openid email profile',
};

// False until the user pool and app client IDs are provided (see .env.example).
export const isCognitoConfigured = Boolean(userPoolId && cognitoConfig.clientId);

// Local runs without Cognito can offer a demo passenger and a demo administrator instead.
export const isDemoSignIn = !isCognitoConfigured && process.env.NEXT_PUBLIC_DEMO_SIGN_IN === 'true';

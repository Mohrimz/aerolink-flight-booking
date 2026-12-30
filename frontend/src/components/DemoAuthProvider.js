'use client';

import { useEffect, useMemo, useState } from 'react';
import { AuthContext } from 'react-oidc-context';

const STORAGE_KEY = 'aerolink.demo-user';

// The passenger matches the bookings created by scripts/seed-demo-data.js.
const demoProfiles = {
  passenger: {
    sub: 'demo-passenger',
    email: 'amara.perera@example.com',
    given_name: 'Amara',
    family_name: 'Perera',
    phone_number: '+94771234567',
  },
  admin: {
    sub: 'demo-admin',
    email: 'admin@aerolink.com',
    given_name: 'AeroLink',
    family_name: 'Admin',
    'cognito:groups': ['ADMIN'],
  },
};

/**
 * Local stand-in for Cognito, so the app can be tried without an AWS account.
 * It fills the same context as react-oidc-context, so useAuth() works unchanged.
 * Only active when NEXT_PUBLIC_DEMO_SIGN_IN is "true" and no user pool is configured.
 */
export default function DemoAuthProvider({ children }) {
  const [role, setRole] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setRole(sessionStorage.getItem(STORAGE_KEY));
    setIsLoading(false);
  }, []);

  const auth = useMemo(() => {
    const profile = demoProfiles[role];
    return {
      isLoading,
      isAuthenticated: Boolean(profile),
      user: profile ? { profile } : null,
      signInAs: (nextRole) => {
        sessionStorage.setItem(STORAGE_KEY, nextRole);
        setRole(nextRole);
      },
      removeUser: async () => {
        sessionStorage.removeItem(STORAGE_KEY);
        setRole(null);
      },
    };
  }, [role, isLoading]);

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

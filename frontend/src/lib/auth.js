const ACCESS_TOKEN_KEY = 'aerolink_access_token';
const REFRESH_TOKEN_KEY = 'aerolink_refresh_token';
const USER_KEY = 'aerolink_user';

function canUseBrowserStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getStoredAuth() {
  if (!canUseBrowserStorage()) {
    return {
      accessToken: null,
      refreshToken: null,
      user: null,
    };
  }

  const userValue = window.localStorage.getItem(USER_KEY);

  return {
    accessToken: window.localStorage.getItem(ACCESS_TOKEN_KEY),
    refreshToken: window.localStorage.getItem(REFRESH_TOKEN_KEY),
    user: userValue ? JSON.parse(userValue) : null,
  };
}

export function getAccessToken() {
  return getStoredAuth().accessToken;
}

export function getRefreshToken() {
  return getStoredAuth().refreshToken;
}

export function setStoredAuth({ accessToken, refreshToken, user = null }) {
  if (!canUseBrowserStorage()) {
    return;
  }

  if (accessToken) {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  }

  if (refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }

  if (user) {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function clearStoredAuth() {
  if (!canUseBrowserStorage()) {
    return;
  }

  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}
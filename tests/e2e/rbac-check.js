#!/usr/bin/env node
/**
 * rbac-check.js: end-to-end RBAC verification for AeroLink
 * ----------------------------------------------------------------------------
 * Verifies that the backend restricts an admin-only endpoint by role:
 *   - A CUSTOMER token hitting an ADMIN endpoint  -> 403 Forbidden  (DENIED)
 *   - An ADMIN token hitting the SAME endpoint     -> 200 OK         (ALLOWED)
 *
 * The admin-only endpoint used is GET /api/users, which is enforced server-side
 * by requireAuth + requireRole('ADMIN') in the auth service.
 *
 * Requirements: Node 18+ (uses the built-in global fetch). No dependencies.
 * Run:          AEROLINK_ADMIN_PASSWORD=<admin-password> node tests/e2e/rbac-check.js
 * Target:       AEROLINK_API (defaults to the local gateway, http://localhost:8080)
 * ----------------------------------------------------------------------------
 */

// ========================== CONFIGURATION ===========================
const BASE_URL = process.env.AEROLINK_API || 'http://localhost:8080';

// Admin account (server-side ADMIN role).
// The password is read from an env var so it is NOT committed to the repo:
//   AEROLINK_ADMIN_PASSWORD=yourpassword node tests/e2e/rbac-check.js
const ADMIN = {
  email: process.env.AEROLINK_ADMIN_EMAIL || 'admin@aerolink.com',
  password: process.env.AEROLINK_ADMIN_PASSWORD || '',
};

// Customer account. Leave email '' to AUTO-REGISTER a fresh throwaway
// CUSTOMER each run (registration always assigns the CUSTOMER role), or set
// AEROLINK_CUSTOMER_EMAIL / AEROLINK_CUSTOMER_PASSWORD to use your own.
const CUSTOMER = {
  email: process.env.AEROLINK_CUSTOMER_EMAIL || '',
  password: process.env.AEROLINK_CUSTOMER_PASSWORD || 'CustomerPass123',
};

// The admin-only endpoint used for the check.
const ADMIN_ENDPOINT = { method: 'GET', path: '/api/users' };
// ====================================================================

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const DIM = '\x1b[2m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  // Sign-in is limited to 5 requests a minute per IP, so wait instead of failing.
  for (let attempt = 0; attempt < 12; attempt += 1) {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status !== 429) break;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* no body */
  }
  return { status: res.status, json };
}

async function login(creds, label) {
  const { status, json } = await api('/api/auth/login', { method: 'POST', body: creds });
  if (status !== 200 || !json?.accessToken) {
    throw new Error(`${label} login failed (HTTP ${status}): ${json?.error || JSON.stringify(json)}`);
  }
  return { token: json.accessToken, role: json.user?.role, email: creds.email };
}

async function ensureCustomer() {
  if (CUSTOMER.email) {
    return login(CUSTOMER, 'Customer');
  }
  // Auto-register a unique throwaway customer (always CUSTOMER role).
  const email = `rbac-customer-${Date.now()}@aerolink.com`;
  const payload = { firstName: 'Rbac', lastName: 'Tester', email, password: CUSTOMER.password };
  const reg = await api('/api/auth/register', { method: 'POST', body: payload });
  if (reg.status !== 201 && reg.status !== 409) {
    throw new Error(
      `Customer auto-register failed (HTTP ${reg.status}): ${reg.json?.error || JSON.stringify(reg.json)}`
    );
  }
  console.log(`${DIM}  (auto-registered customer ${email})${RESET}`);
  return login({ email, password: CUSTOMER.password }, 'Customer');
}

function line(ok, text) {
  return `${ok ? GREEN + '  ✓ PASS' : RED + '  ✗ FAIL'}${RESET}  ${text}`;
}

async function main() {
  console.log(`\n${BOLD}AeroLink RBAC enforcement test${RESET}`);
  console.log(`${DIM}Target: ${BASE_URL}${RESET}`);
  console.log(`${DIM}Admin endpoint under test: ${ADMIN_ENDPOINT.method} ${ADMIN_ENDPOINT.path}${RESET}\n`);

  if (!ADMIN.password) {
    console.error(
      `${RED}Missing admin password.${RESET} Run:  ${BOLD}AEROLINK_ADMIN_PASSWORD=<password> node tests/e2e/rbac-check.js${RESET}`
    );
    process.exit(2);
  }

  let admin, customer;
  try {
    admin = await login(ADMIN, 'Admin');
    console.log(`${DIM}  admin logged in  -> role=${admin.role}${RESET}`);
    customer = await ensureCustomer();
    console.log(`${DIM}  customer logged in -> role=${customer.role}${RESET}\n`);
  } catch (err) {
    console.error(`${RED}Setup failed: ${err.message}${RESET}`);
    console.error(`${YELLOW}Is the backend running, and are the ADMIN creds at the top correct?${RESET}`);
    process.exit(2);
  }

  const results = [];

  // ---- TEST 1: CUSTOMER is DENIED (expect 403) ----
  const denied = await api(ADMIN_ENDPOINT.path, { method: ADMIN_ENDPOINT.method, token: customer.token });
  const deniedOk = denied.status === 403;
  results.push(deniedOk);
  console.log(`${BOLD}1) CUSTOMER token -> ${ADMIN_ENDPOINT.method} ${ADMIN_ENDPOINT.path}${RESET}`);
  console.log(
    `     expected 403 Forbidden, got ${denied.status} ${denied.json?.error ? `(${denied.json.error})` : ''}`
  );
  console.log(line(deniedOk, deniedOk ? 'access correctly DENIED for CUSTOMER' : 'customer was NOT blocked'));

  // ---- TEST 2: ADMIN is ALLOWED (expect 200) ----
  const allowed = await api(ADMIN_ENDPOINT.path, { method: ADMIN_ENDPOINT.method, token: admin.token });
  const allowedOk = allowed.status === 200;
  results.push(allowedOk);
  const userCount = allowed.json?.count ?? (Array.isArray(allowed.json?.users) ? allowed.json.users.length : '?');
  console.log(`\n${BOLD}2) ADMIN token -> ${ADMIN_ENDPOINT.method} ${ADMIN_ENDPOINT.path}${RESET}`);
  console.log(`     expected 200 OK, got ${allowed.status}${allowedOk ? ` (returned ${userCount} users)` : ''}`);
  const adminMsg = allowedOk
    ? 'access correctly ALLOWED for ADMIN'
    : allowed.status >= 500
      ? `ADMIN was authorized (not 401/403) but the endpoint returned a server error ${allowed.status} ` +
        `(${allowed.json?.message || allowed.json?.error || 'unknown'}): a backend bug, not an RBAC failure`
      : `ADMIN was unexpectedly blocked (${allowed.status})`;
  console.log(line(allowedOk, adminMsg));

  // ---- BONUS (informational): is POST /api/flights also enforced server-side? ----
  // Empty body so nothing is created even if the endpoint is unprotected:
  //   403 => enforced server-side;  400 => NOT enforced (UI-gated only).
  const flightProbe = await api('/api/flights', { method: 'POST', token: customer.token, body: {} });
  console.log(`\n${BOLD}3) [info] CUSTOMER token -> POST /api/flights (empty body)${RESET}`);
  if (flightProbe.status === 403) {
    console.log(`${GREEN}     ✓ also enforced server-side (403 Forbidden)${RESET}`);
  } else {
    console.log(`${YELLOW}     ⚠ got ${flightProbe.status} — flight management is NOT enforced server-side`);
    console.log(`       (it is gated only by AdminRoute in the UI). Recommend adding`);
    console.log(`       requireAuth + requireRole('ADMIN') to the flight admin routes.${RESET}`);
  }

  // ---- VERDICT ----
  const pass = results.every(Boolean);
  console.log(`\n${BOLD}=================== RBAC VERDICT ===================${RESET}`);
  console.log(
    `  CUSTOMER -> admin endpoint : ${deniedOk ? GREEN + '403 DENIED ✓' : RED + `${denied.status} NOT DENIED ✗`}${RESET}`
  );
  console.log(
    `  ADMIN    -> admin endpoint : ${allowedOk ? GREEN + '200 ALLOWED ✓' : RED + `${allowed.status} BLOCKED ✗`}${RESET}`
  );
  console.log(
    `  ${pass ? GREEN + BOLD + 'RESULT: PASS — RBAC is enforced.' : RED + BOLD + 'RESULT: FAIL — RBAC not enforced as expected.'}${RESET}`
  );
  console.log(`${BOLD}====================================================${RESET}\n`);

  process.exit(pass ? 0 : 1);
}

main().catch((err) => {
  console.error(`${RED}Unexpected error: ${err.message}${RESET}`);
  process.exit(2);
});

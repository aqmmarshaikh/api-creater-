# Authentication & User Account Architecture

## 1. Overview
Authentication in TechyBoy API Platform uses **Firebase Authentication** for identity management coupled with server-side profile verification and role-based access control in Firestore.

---

## 2. Authentication Flows

### A. Sign Up (`/signup`)
1. User provides Full Name, Email, Password, and Password Confirmation.
2. Client validates input with Zod schema (`authSchema.signup`).
3. `createUserWithEmailAndPassword(auth, email, password)` creates the user in Firebase Auth.
4. `updateProfile(user, { displayName })` syncs user display name.
5. Server action or Firestore client creates `users/{uid}` profile with defaults:
   - `role: "user"`
   - `status: "active"`
   - `apiSlotLimit: 5`
   - `activeApiCount: 0`
6. User is redirected to `/dashboard`.

### B. Sign In (`/login`)
1. User submits Email and Password.
2. `signInWithEmailAndPassword(auth, email, password)` executes.
3. System verifies `users/{uid}` in Firestore. If missing, it safely initializes default profile without overwriting existing roles.
4. `lastLoginAt` timestamp is updated.
5. Account status (`active`, `suspended`, `disabled`) is checked. If suspended or disabled, operations are restricted.
6. User is redirected to destination route.

### C. Password Reset (`/forgot-password`)
1. User submits Email address.
2. `sendPasswordResetEmail(auth, email)` triggers Firebase password reset email.
3. UI presents privacy-safe confirmation: *"If an account exists for this email, a password reset link has been sent."*

### D. Sign Out
1. `signOut(auth)` clears Firebase credentials.
2. React `AuthContext` state resets immediately.
3. User is routed to `/login`.

---

## 3. Account Status & Authorization Enforcement
- **`active`**: Full access to dashboard, API key generation (up to 5 slots), and gateway request routing.
- **`suspended`**: Read-only dashboard view with warning banner; all API gateway requests rejected with `403 ACCOUNT_SUSPENDED`.
- **`disabled`**: Access fully blocked; all API requests rejected with `403 ACCOUNT_DISABLED`.

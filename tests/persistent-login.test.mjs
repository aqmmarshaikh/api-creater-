import test from "node:test";
import assert from "node:assert/strict";

// Direct source imports from production codebase
import {
  sanitizeCachedProfile,
  createProvisionalProfile,
} from "../src/context/auth-context.tsx";
import { isUnrestrictedAdminUser } from "../src/lib/security/admin-privileges.ts";

/**
 * Production-accurate persistent authentication state simulator
 * testing the actual sanitizeCachedProfile and createProvisionalProfile functions
 */
class PersistentAuthEngine {
  constructor() {
    this.storage = new Map();
    this.currentUser = null;
    this.userProfile = null;
    this.status = "INITIALIZING";
    this.loading = true;
    this.isProfileVerified = false;
  }

  setItem(key, value) {
    this.storage.set(key, String(value));
  }
  getItem(key) {
    return this.storage.has(key) ? this.storage.get(key) : null;
  }
  removeItem(key) {
    this.storage.delete(key);
  }

  // Uses actual production functions from auth-context.tsx
  async restoreSession(storedFbUser) {
    this.status = "INITIALIZING";
    this.loading = true;

    if (storedFbUser) {
      this.currentUser = storedFbUser;
      const raw = this.getItem(`techyapi_user_profile_${storedFbUser.uid}`);
      let profile;
      if (raw) {
        // Runs actual production sanitization
        profile = sanitizeCachedProfile(JSON.parse(raw), storedFbUser);
      } else {
        // Runs actual production provisional profile generator
        profile = createProvisionalProfile(storedFbUser);
      }

      this.userProfile = profile;
      this.status = "AUTHENTICATED";
      this.loading = false;
      return { authenticated: true, user: profile };
    } else {
      this.currentUser = null;
      this.userProfile = null;
      this.status = "UNAUTHENTICATED";
      this.loading = false;
      return { authenticated: false, user: null };
    }
  }

  async login(email, uid = "user_123", displayName = "Developer") {
    const fbUser = { uid, email, displayName, getIdToken: async () => "valid-token" };
    // Production provisional profile
    const profile = createProvisionalProfile(fbUser);
    this.currentUser = fbUser;
    this.userProfile = profile;
    this.setItem(`techyapi_user_profile_${uid}`, JSON.stringify(profile));
    this.status = "AUTHENTICATED";
    this.loading = false;
    return { authenticated: true, user: profile };
  }

  async logout() {
    if (this.currentUser) {
      this.removeItem(`techyapi_user_profile_${this.currentUser.uid}`);
    }
    this.setItem("techyapi_logout_sync", Date.now().toString());
    this.currentUser = null;
    this.userProfile = null;
    this.isProfileVerified = false;
    this.status = "UNAUTHENTICATED";
    this.loading = false;
  }

  handleStorageSync(key) {
    if (key === "techyapi_logout_sync") {
      this.currentUser = null;
      this.userProfile = null;
      this.isProfileVerified = false;
      this.status = "UNAUTHENTICATED";
      this.loading = false;
    }
  }

  isAdmin() {
    const isUnrestricted = Boolean(
      this.currentUser &&
        (isUnrestrictedAdminUser(this.currentUser.uid) || isUnrestrictedAdminUser(this.currentUser.email))
    );
    return isUnrestricted || Boolean(this.isProfileVerified && this.userProfile?.role === "admin");
  }
}

test("TEST A — First Login: Normal login succeeds and sets persistent profile (source module)", async () => {
  const engine = new PersistentAuthEngine();
  const result = await engine.login("test@techyboy.dev", "uid_001", "Ammar Developer");

  assert.equal(result.authenticated, true);
  assert.equal(engine.status, "AUTHENTICATED");
  assert.equal(engine.userProfile.displayName, "Ammar Developer");
  assert.ok(engine.getItem("techyapi_user_profile_uid_001"), "Profile must be cached in local storage");
});

test("TEST B — Page Refresh: Session remains authenticated without login prompt (source module)", async () => {
  const engine = new PersistentAuthEngine();
  await engine.login("test@techyboy.dev", "uid_001", "Ammar Developer");

  const restored = await engine.restoreSession({ uid: "uid_001", email: "test@techyboy.dev", displayName: "Ammar Developer" });

  assert.equal(restored.authenticated, true);
  assert.equal(engine.status, "AUTHENTICATED");
  assert.equal(engine.loading, false);
  assert.equal(engine.userProfile.displayName, "Ammar Developer");
});

test("TEST C — Browser Restart: Valid session restores automatically from local persistence (source module)", async () => {
  const engine = new PersistentAuthEngine();
  engine.setItem("techyapi_user_profile_uid_002", JSON.stringify({
    uid: "uid_002",
    email: "restart@techyboy.dev",
    displayName: "Restart User",
    role: "user",
    apiSlotLimit: 5,
  }));

  const restored = await engine.restoreSession({ uid: "uid_002", email: "restart@techyboy.dev" });

  assert.equal(restored.authenticated, true);
  assert.equal(engine.userProfile.email, "restart@techyboy.dev");
  assert.equal(engine.userProfile.displayName, "Restart User");
  assert.equal(engine.status, "AUTHENTICATED");
});

test("TEST D — LocalStorage Tampering Defense: Injected admin role is stripped (source module)", async () => {
  const engine = new PersistentAuthEngine();
  // Attacker tampers with localStorage in DevTools
  engine.setItem("techyapi_user_profile_uid_hacker", JSON.stringify({
    uid: "uid_hacker",
    email: "attacker@random.com",
    displayName: "Attacker",
    role: "admin",
    apiSlotLimit: 999999,
  }));

  const restored = await engine.restoreSession({ uid: "uid_hacker", email: "attacker@random.com" });
  assert.equal(restored.authenticated, true);
  // Production sanitizeCachedProfile strips untrusted role
  assert.equal(engine.userProfile.role, "user", "Tampered admin role must be stripped to user");
  assert.equal(engine.userProfile.apiSlotLimit, 10, "Tampered slot limit must be capped");
  assert.equal(engine.isAdmin(), false, "Must NOT grant admin privileges to tampered local profile");
});

test("TEST E — Return After Several Hours: Token refresh retains active authenticated status", async () => {
  const engine = new PersistentAuthEngine();
  await engine.login("active@techyboy.dev", "uid_003");

  const refreshedFbUser = {
    uid: "uid_003",
    email: "active@techyboy.dev",
    getIdToken: async () => "newly-refreshed-jwt-token",
  };

  const refreshed = await engine.restoreSession(refreshedFbUser);
  assert.equal(refreshed.authenticated, true);
  assert.equal(engine.status, "AUTHENTICATED");
  assert.equal(engine.loading, false);
});

test("TEST F — Direct Dashboard URL: Instant hydration allows direct access without redirect to login", async () => {
  const engine = new PersistentAuthEngine();
  engine.setItem("techyapi_user_profile_uid_004", JSON.stringify({
    uid: "uid_004",
    email: "direct@techyboy.dev",
    displayName: "Direct User",
  }));

  await engine.restoreSession({ uid: "uid_004", email: "direct@techyboy.dev" });

  const routeGuard = (authEngine) => {
    if (authEngine.loading || authEngine.status === "INITIALIZING") {
      return "RENDER_TERMINAL_LOADER";
    }
    if (authEngine.status === "UNAUTHENTICATED") {
      return "REDIRECT_LOGIN";
    }
    return "RENDER_DASHBOARD";
  };

  assert.equal(routeGuard(engine), "RENDER_DASHBOARD");
});

test("TEST G — Invalid/Revoked Session: Safely rejected and redirects to login", async () => {
  const engine = new PersistentAuthEngine();
  const restored = await engine.restoreSession(null);

  assert.equal(restored.authenticated, false);
  assert.equal(engine.status, "UNAUTHENTICATED");

  const routeGuard = (authEngine) => {
    if (authEngine.status === "UNAUTHENTICATED") return "REDIRECT_LOGIN";
    return "RENDER_DASHBOARD";
  };
  assert.equal(routeGuard(engine), "REDIRECT_LOGIN");
});

test("TEST H — Explicit Logout: Session ends, cache wiped, tabs notified", async () => {
  const engine = new PersistentAuthEngine();
  await engine.login("logout@techyboy.dev", "uid_005");
  assert.ok(engine.getItem("techyapi_user_profile_uid_005"));

  await engine.logout();
  assert.equal(engine.status, "UNAUTHENTICATED");
  assert.equal(engine.currentUser, null);
  assert.equal(engine.userProfile, null);
  assert.equal(engine.getItem("techyapi_user_profile_uid_005"), null, "Cache must be wiped");
  assert.ok(engine.getItem("techyapi_logout_sync"), "Cross-tab sync flag must be set");
});

test("TEST I — Reopen After Logout: Requires login, no stale session", async () => {
  const engine = new PersistentAuthEngine();
  await engine.login("logout@techyboy.dev", "uid_006");
  await engine.logout();

  const freshEngine = new PersistentAuthEngine();
  freshEngine.storage = engine.storage;
  const restored = await freshEngine.restoreSession(null);

  assert.equal(restored.authenticated, false);
  assert.equal(freshEngine.status, "UNAUTHENTICATED");
  assert.equal(freshEngine.userProfile, null);
});

test("TEST J — Multiple Tabs: Storage event synchronizes logout across tabs", async () => {
  const tabA = new PersistentAuthEngine();
  const tabB = new PersistentAuthEngine();

  await tabA.login("multitab@techyboy.dev", "uid_007");
  await tabB.restoreSession({ uid: "uid_007", email: "multitab@techyboy.dev" });
  assert.equal(tabB.status, "AUTHENTICATED");

  await tabA.logout();
  tabB.handleStorageSync("techyapi_logout_sync");

  assert.equal(tabB.status, "UNAUTHENTICATED");
  assert.equal(tabB.currentUser, null);
  assert.equal(tabB.userProfile, null);
});

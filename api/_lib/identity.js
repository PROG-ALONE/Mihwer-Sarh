"use strict";

class IdentityError extends Error {
  constructor(code, status = 401) {
    super(code);
    this.name = "IdentityError";
    this.code = code;
    this.status = status;
  }
}

class IdentityProvider {
  async verifyIdentity() {
    throw new IdentityError("identity_provider_unavailable", 503);
  }
}

class SarhIdentityProvider extends IdentityProvider {
  constructor({ env = process.env, fetchImpl = fetch } = {}) {
    super();
    this.env = env;
    this.fetchImpl = fetchImpl;
  }

  async verifyIdentity(token) {
    const identity = await new MihwarAuthIdentityProvider({
      env: { ...this.env, MIHWAR_SARH_MODE: "disabled" }, fetchImpl: this.fetchImpl, identityOnly: true
    }).verifyIdentity(token);
    let central;
    try { central = new URL(this.env.MIHWAR_SARH_URL); } catch {
      throw new IdentityError("sarh_configuration_unavailable", 503);
    }
    const local = central.protocol === "http:" && ["localhost", "127.0.0.1"].includes(central.hostname);
    if ((!local && (central.protocol !== "https:" || !/^[a-z0-9-]+\.supabase\.co$/.test(central.hostname))) ||
        central.pathname !== "/" || central.search || central.hash || central.username || central.password ||
        !this.env.MIHWAR_SARH_ANON_KEY || !this.env.MIHWAR_SUPABASE_SERVICE_ROLE_KEY) {
      throw new IdentityError("sarh_configuration_unavailable", 503);
    }
    let access;
    let currentStatus;
    try {
      const response = await this.fetchImpl(new URL("/functions/v1/sarh-licensing", central), {
        method: "POST",
        headers: { apikey: this.env.MIHWAR_SARH_ANON_KEY, authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ action: "product-access" }),
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new IdentityError("sarh_access_unavailable", response.status === 401 ? 401 : 503);
      access = await response.json();
      if (access?.status === "link_required") throw new IdentityError("sarh_account_link_required", 403);
      if (access?.product_subject !== identity.mihwarUserId || access?.product_slug !== "mihwer" ||
          !["lifetime", "trial_active", "trial_expired", "revoked"].includes(access?.status) ||
          !/^[0-9a-f-]{36}$/i.test(access?.sarh_user_id || "")) {
        throw new IdentityError("invalid_sarh_access", 503);
      }
      const key = this.env.MIHWAR_SUPABASE_SERVICE_ROLE_KEY;
      const synced = await this.fetchImpl(new URL("/rest/v1/rpc/sync_sarh_linked_access", this.env.MIHWAR_SUPABASE_URL), {
        method: "POST",
        headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({
          p_owner: identity.mihwarUserId, p_sarh_user: access.sarh_user_id, p_status: access.status,
          p_trial_started: access.trial_started_at, p_verified: access.verified_at
        }),
        signal: AbortSignal.timeout(10000)
      });
      if (!synced.ok) throw new IdentityError("sarh_access_sync_failed", 503);
      const snapshot = await synced.json();
      if (snapshot?.synced !== true || !["lifetime", "trial_active", "trial_expired", "revoked"].includes(snapshot.status)) {
        throw new IdentityError("sarh_access_sync_failed", 503);
      }
      currentStatus = snapshot.status;
    } catch (error) {
      if (error instanceof IdentityError) throw error;
      throw new IdentityError("sarh_access_unavailable", 503);
    }
    return Object.freeze({ ...identity, issuer: central.origin, permissions:
      ["lifetime", "trial_active"].includes(currentStatus) ? ["data:read", "data:write"] : ["data:read"] });
  }
}

class MihwarAuthIdentityProvider extends IdentityProvider {
  constructor({ env = process.env, fetchImpl = fetch, identityOnly = false } = {}) {
    super();
    this.env = env;
    this.fetchImpl = fetchImpl;
    this.identityOnly = identityOnly;
  }

  async verifyIdentity(token) {
    if (this.env.MIHWAR_SARH_MODE === "linked") {
      return new SarhIdentityProvider({ env: this.env, fetchImpl: this.fetchImpl }).verifyIdentity(token);
    }
    const baseUrl = this.env.MIHWAR_SUPABASE_URL;
    const publicKey = this.env.MIHWAR_SUPABASE_ANON_KEY;
    if (!baseUrl || !publicKey || typeof token !== "string" || !token.trim()) {
      throw new IdentityError("identity_provider_unavailable", 503);
    }

    let projectUrl;
    try {
      projectUrl = new URL(baseUrl);
    } catch {
      throw new IdentityError("identity_provider_unavailable", 503);
    }
    const isHostedProject = projectUrl.protocol === "https:" &&
      /^[a-z0-9-]+\.supabase\.co$/i.test(projectUrl.hostname);
    const isLocalProject = projectUrl.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(projectUrl.hostname) &&
      Boolean(projectUrl.port);
    if ((!isHostedProject && !isLocalProject) ||
        projectUrl.pathname !== "/" || projectUrl.search || projectUrl.hash) {
      throw new IdentityError("identity_provider_unavailable", 503);
    }

    let response;
    try {
      response = await this.fetchImpl(new URL("/auth/v1/user", projectUrl), {
        signal: AbortSignal.timeout(10000),
        headers: {
          apikey: publicKey,
          authorization: `Bearer ${token}`,
          accept: "application/json"
        }
      });
    } catch {
      throw new IdentityError("identity_provider_unavailable", 503);
    }
    if (response.status === 401 || response.status === 403) {
      throw new IdentityError("unauthenticated", 401);
    }
    if (!response.ok) throw new IdentityError("identity_provider_unavailable", 503);

    let user;
    try {
      user = await response.json();
    } catch {
      throw new IdentityError("identity_provider_unavailable", 503);
    }
    const userId = user?.id;
    const confirmed = Boolean(user?.email_confirmed_at || user?.phone_confirmed_at);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId || "") ||
        !confirmed) {
      throw new IdentityError("identity_verification_required", 403);
    }
    const identity = {
      issuer: new URL("/auth/v1", projectUrl).toString().replace(/\/$/, ""),
      subject: userId,
      mihwarUserId: userId,
      databaseAccessToken: token
    };
    if (this.identityOnly) return Object.freeze(identity);

    let accessResponse;
    let access;
    try {
      accessResponse = await this.fetchImpl(new URL("/rest/v1/rpc/get_own_access_status", projectUrl), {
        method: "POST",
        headers: {
          apikey: publicKey,
          authorization: `Bearer ${token}`,
          "content-type": "application/json"
        },
        body: "{}",
        signal: AbortSignal.timeout(10000)
      });
      if (accessResponse.status === 401) throw new IdentityError("unauthenticated", 401);
      if (!accessResponse.ok) throw new IdentityError("access_status_unavailable", 503);
      access = await accessResponse.json();
    } catch (error) {
      if (error instanceof IdentityError) throw error;
      throw new IdentityError("access_status_unavailable", 503);
    }
    if (!["trial_not_started", "trial_active", "trial_expired", "activated", "suspended"].includes(access?.status)) {
      throw new IdentityError("invalid_access_status", 503);
    }
    return Object.freeze({
      ...identity,
      permissions: ["trial_active", "activated"].includes(access.status)
        ? ["data:read", "data:write", "access:manage"]
        : ["data:read", "access:manage"]
    });
  }
}

function createTestIdentityProvider() {
  if (process.env.NODE_ENV !== "test" || process.env.VERCEL === "1" || process.env.VERCEL_ENV === "production") {
    throw new Error("test_identity_provider_is_test_only");
  }

  const testPrincipals = new Map([
    ["test-token-user-a", {
      issuer: "https://mihwar.test.invalid",
      subject: "user-a",
      mihwarUserId: "00000000-0000-4000-8000-000000000001",
      databaseAccessToken: "test-database-token-a",
      permissions: ["data:read", "data:write"]
    }],
    ["test-token-user-b", {
      issuer: "https://mihwar.test.invalid",
      subject: "user-b",
      mihwarUserId: "00000000-0000-4000-8000-000000000002",
      databaseAccessToken: "test-database-token-b",
      permissions: ["data:read", "data:write"]
    }]
  ]);

  return {
    async verifyIdentity(token) {
      const identity = testPrincipals.get(token);
      if (!identity) throw new IdentityError("unauthenticated");
      return Object.freeze({ ...identity });
    }
  };
}

function bearerToken(request) {
  const authorization = request.headers?.authorization || request.headers?.Authorization;
  const match = typeof authorization === "string" && authorization.match(/^Bearer ([^\s]+)$/i);
  if (!match) throw new IdentityError("unauthenticated");
  return match[1];
}

async function verifyIdentity(request, provider) {
  if (!provider || typeof provider.verifyIdentity !== "function") {
    throw new IdentityError("identity_provider_unavailable", 503);
  }
  const identity = await provider.verifyIdentity(bearerToken(request));
  if (
    !identity ||
    typeof identity.issuer !== "string" ||
    typeof identity.subject !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(identity.mihwarUserId)
  ) {
    throw new IdentityError("invalid_verified_identity", 401);
  }
  return Object.freeze({
    issuer: identity.issuer,
    subject: identity.subject,
    mihwarUserId: identity.mihwarUserId,
    databaseAccessToken: identity.databaseAccessToken,
    permissions: Object.freeze(Array.isArray(identity.permissions) ? [...identity.permissions] : [])
  });
}

async function getAuthenticatedUser(request, provider) {
  return verifyIdentity(request, provider);
}

function requirePermission(user, permission) {
  if (!user?.permissions?.includes(permission)) {
    throw new IdentityError("forbidden", 403);
  }
  return user;
}

async function resolveMihwarProfile(identity, env = process.env, fetchImpl = fetch) {
  if (!identity?.databaseAccessToken) {
    throw new IdentityError("database_identity_unavailable", 503);
  }
  const baseUrl = env.MIHWAR_SUPABASE_URL;
  const publicKey = env.MIHWAR_SUPABASE_ANON_KEY;
  if (!baseUrl || !publicKey) {
    throw new IdentityError("database_configuration_unavailable", 503);
  }

  const url = new URL("/rest/v1/mihwer_users", baseUrl);
  url.searchParams.set("id", `eq.${identity.mihwarUserId}`);
  url.searchParams.set("select", "id,status");
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(10000),
    headers: {
      apikey: publicKey,
      authorization: `Bearer ${identity.databaseAccessToken}`,
      accept: "application/json"
    }
  });
  if (!response.ok) throw new IdentityError("profile_lookup_failed", response.status === 401 ? 401 : 503);
  const profiles = await response.json();
  const profile = Array.isArray(profiles) ? profiles[0] : null;
  if (!profile || profile.id !== identity.mihwarUserId || profile.status !== "active") {
    throw new IdentityError("profile_unavailable", 403);
  }
  return Object.freeze({ id: profile.id, status: profile.status });
}

module.exports = {
  IdentityError,
  IdentityProvider,
  SarhIdentityProvider,
  MihwarAuthIdentityProvider,
  createTestIdentityProvider,
  verifyIdentity,
  getAuthenticatedUser,
  resolveMihwarProfile,
  requirePermission
};

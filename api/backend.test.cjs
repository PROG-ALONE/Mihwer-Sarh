"use strict";

process.env.NODE_ENV = "test";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const {
  IdentityError,
  SarhIdentityProvider,
  MihwarAuthIdentityProvider,
  createTestIdentityProvider,
  getAuthenticatedUser,
  requirePermission,
  resolveMihwarProfile
} = require("./_lib/identity");
const { RESOURCES, createHandler } = require("./_lib/mihwar-data");

const userA = "00000000-0000-4000-8000-000000000001";

function request(method, resource, { token = "test-token-user-a", query = {}, body } = {}) {
  return {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    query: { resource, ...query },
    body
  };
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" }
  });
}

test("Sarh identity adapter fails closed without Mihwar Auth configuration", async () => {
  const provider = new SarhIdentityProvider({ env: {} });
  await assert.rejects(provider.verifyIdentity("anything"), (error) =>
    error instanceof IdentityError &&
    error.code === "identity_provider_unavailable" &&
    error.status === 503
  );
});

test("Mihwar Supabase Auth verifies bearer sessions server-side and requires verified email or phone", async () => {
  const requests = [];
  const provider = new MihwarAuthIdentityProvider({
    env: {
      MIHWAR_SUPABASE_URL: "https://mihwer-project.supabase.co",
      MIHWAR_SUPABASE_ANON_KEY: "public-anon-key"
    },
    fetchImpl: async (url, options) => {
      const requestUrl = new URL(url);
      requests.push({ url: requestUrl, headers: options.headers });
      if (requestUrl.pathname.endsWith("/get_own_access_status")) return jsonResponse({ status: "trial_active" });
      return jsonResponse({
        id: userA,
        email: "person@example.test",
        email_confirmed_at: "2026-11-23T12:00:00Z"
      });
    }
  });
  const identity = await provider.verifyIdentity("verified-access-token");
  assert.equal(requests[0].url.href, "https://mihwer-project.supabase.co/auth/v1/user");
  assert.equal(requests[0].headers.apikey, "public-anon-key");
  assert.equal(requests[0].headers.authorization, "Bearer verified-access-token");
  assert.equal(requests[1].url.pathname, "/rest/v1/rpc/get_own_access_status");
  assert.equal(requests[1].headers.authorization, "Bearer verified-access-token");
  assert.equal(identity.issuer, "https://mihwer-project.supabase.co/auth/v1");
  assert.equal(identity.subject, userA);
  assert.equal(identity.mihwarUserId, userA);
  assert.equal(identity.databaseAccessToken, "verified-access-token");

  const unconfirmed = new MihwarAuthIdentityProvider({
    env: {
      MIHWAR_SUPABASE_URL: "https://mihwer-project.supabase.co",
      MIHWAR_SUPABASE_ANON_KEY: "public-anon-key"
    },
    fetchImpl: async () => jsonResponse({
      id: userA,
      email: "person@example.test",
      email_confirmed_at: null
    })
  });
  await assert.rejects(unconfirmed.verifyIdentity("unconfirmed-token"), error =>
    error.code === "identity_verification_required" && error.status === 403);

  const phoneVerified = new MihwarAuthIdentityProvider({
    env: {
      MIHWAR_SUPABASE_URL: "https://mihwer-project.supabase.co",
      MIHWAR_SUPABASE_ANON_KEY: "public-anon-key"
    },
    fetchImpl: async url => new URL(url).pathname.endsWith("/get_own_access_status")
      ? jsonResponse({ status: "trial_active" })
      : jsonResponse({
        id: userA,
        email: null,
        phone: "+966500000000",
        email_confirmed_at: null,
        phone_confirmed_at: "2026-11-23T12:00:00Z"
      })
  });
  assert.equal((await phoneVerified.verifyIdentity("phone-token")).subject, userA);
});

test("standalone access permissions come from the server and fail closed on invalid status", async () => {
  const env = {
    MIHWAR_SUPABASE_URL: "https://mihwer-project.supabase.co",
    MIHWAR_SUPABASE_ANON_KEY: "public-anon-key"
  };
  for (const [status, canWrite] of [
    ["trial_not_started", false], ["trial_active", true], ["trial_expired", false],
    ["activated", true], ["suspended", false]
  ]) {
    const provider = new MihwarAuthIdentityProvider({
      env,
      fetchImpl: async url => new URL(url).pathname === "/auth/v1/user"
        ? jsonResponse({ id: userA, email_confirmed_at: "2026-11-23T12:00:00Z" })
        : jsonResponse({ status })
    });
    const identity = await provider.verifyIdentity("verified-access-token");
    assert.equal(identity.permissions.includes("data:write"), canWrite, status);
    assert.ok(identity.permissions.includes("data:read"));
    assert.ok(identity.permissions.includes("access:manage"));
  }
  for (const result of [jsonResponse({ status: "unknown" }), jsonResponse({}, 503)]) {
    const provider = new MihwarAuthIdentityProvider({
      env,
      fetchImpl: async url => new URL(url).pathname === "/auth/v1/user"
        ? jsonResponse({ id: userA, email_confirmed_at: "2026-11-23T12:00:00Z" })
        : result
    });
    await assert.rejects(provider.verifyIdentity("verified-access-token"), error =>
      error.status === 503 && ["invalid_access_status", "access_status_unavailable"].includes(error.code));
  }
});

test("Mihwar Supabase Auth rejects invalid sessions and unsafe project URLs", async () => {
  const invalidSession = new MihwarAuthIdentityProvider({
    env: {
      MIHWAR_SUPABASE_URL: "https://mihwer-project.supabase.co",
      MIHWAR_SUPABASE_ANON_KEY: "public-anon-key"
    },
    fetchImpl: async () => jsonResponse({ message: "invalid token" }, 401)
  });
  await assert.rejects(invalidSession.verifyIdentity("invalid-token"), error =>
    error.code === "unauthenticated" && error.status === 401);

  const unsafeProject = new MihwarAuthIdentityProvider({
    env: {
      MIHWAR_SUPABASE_URL: "https://untrusted.example.test",
      MIHWAR_SUPABASE_ANON_KEY: "public-anon-key"
    },
    fetchImpl: async () => {
      throw new Error("must_not_fetch");
    }
  });
  await assert.rejects(unsafeProject.verifyIdentity("token"), error =>
    error.code === "identity_provider_unavailable" && error.status === 503);
});

test("test identities are not selectable outside test mode", () => {
  const original = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  process.env.NODE_ENV = "production";
  try {
    assert.throws(() => createTestIdentityProvider(), /test_identity_provider_is_test_only/);
  } finally {
    process.env.NODE_ENV = original;
  }

  process.env.NODE_ENV = "test";
  process.env.VERCEL = "1";
  try {
    assert.throws(() => createTestIdentityProvider(), /test_identity_provider_is_test_only/);
  } finally {
    process.env.NODE_ENV = original;
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  }
});

test("identity uses only verified provider output, not caller-supplied user ids", async () => {
  const provider = createTestIdentityProvider();
  const identity = await getAuthenticatedUser({
    headers: { authorization: "Bearer test-token-user-a", "x-user-id": "arbitrary" }
  }, provider);
  assert.equal(identity.mihwarUserId, userA);
  assert.equal(identity.subject, "user-a");
  assert.equal(identity.databaseAccessToken, "test-database-token-a");
});

test("authentication and permission checks reject missing credentials and grants", async () => {
  const provider = createTestIdentityProvider();
  await assert.rejects(getAuthenticatedUser({ headers: {} }, provider), (error) => error.code === "unauthenticated");
  const identity = await getAuthenticatedUser({ headers: { authorization: "Bearer test-token-user-a" } }, provider);
  assert.throws(() => requirePermission(identity, "admin"), (error) => error.code === "forbidden");
});

test("profile lookup uses the database token and fails unless an active matching profile exists", async () => {
  const provider = createTestIdentityProvider();
  const identity = await getAuthenticatedUser({ headers: { authorization: "Bearer test-token-user-a" } }, provider);
  let calledUrl;
  let calledHeaders;
  const profile = await resolveMihwarProfile(identity, {
    MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid",
    MIHWAR_SUPABASE_ANON_KEY: "public-test-key"
  }, async (url, options) => {
    calledUrl = new URL(url);
    calledHeaders = options.headers;
    return jsonResponse([{ id: userA, status: "active" }]);
  });
  assert.deepEqual(profile, { id: userA, status: "active" });
  assert.equal(calledUrl.searchParams.get("id"), `eq.${userA}`);
  assert.equal(calledHeaders.authorization, "Bearer test-database-token-a");
  assert.equal(calledHeaders.apikey, "public-test-key");

  await assert.rejects(resolveMihwarProfile(identity, {
    MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid",
    MIHWAR_SUPABASE_ANON_KEY: "public-test-key"
  }, async () => jsonResponse([{ id: userA, status: "disabled" }])), (error) => error.code === "profile_unavailable");
});

test("resource API scopes reads to the verified profile and bounds pagination", async () => {
  const provider = createTestIdentityProvider();
  let requestUrl;
  let requestOptions;
  const handler = await createHandler({
    provider,
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url, options) => {
      requestUrl = new URL(url);
      requestOptions = options;
      return jsonResponse([{ id: "00000000-0000-4000-8000-000000000003", owner_id: userA }]);
    }
  });
  const result = await handler(request("GET", "tasks", { query: { limit: "25" } }));
  assert.equal(result.status, 200);
  assert.equal(requestUrl.pathname, "/rest/v1/tasks");
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal(requestUrl.searchParams.get("limit"), "25");
  assert.equal(requestOptions.headers.authorization, "Bearer test-database-token-a");

  const invalid = await handler(request("GET", "tasks", { query: { limit: "5000" } }));
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, "invalid_limit");
});

test("resource filters reject non-scalar and empty values instead of widening queries", async () => {
  let calls = 0;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async () => { calls += 1; return jsonResponse([]); }
  });
  for (const query of [
    { id: ["00000000-0000-4000-8000-000000000003"] }, { id: "" },
    { limit: ["25"] }, { limit: "" },
    { start_date_from: ["2026-01-01"], start_date_to: ["2026-01-31"] }
  ]) {
    assert.equal((await handler(request("GET", "tasks", { query }))).status, 400, JSON.stringify(query));
  }
  assert.equal(calls, 0);
});

test("database outages are distinguished from invalid requests for resource and RPC operations", async () => {
  for (const fetchImpl of [
    async () => jsonResponse({ message: "internal database details" }, 503),
    async () => { throw new Error("network unavailable"); }
  ]) {
    const handler = await createHandler({
      provider: createTestIdentityProvider(),
      profileResolver: async () => ({ id: userA, status: "active" }),
      env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
      fetchImpl
    });
    for (const [method, resource] of [["GET", "tasks"], ["POST", "delete-health-records"]]) {
      const result = await handler(request(method, resource));
      assert.equal(result.status, 503);
      assert.equal(result.body.error.code, "database_unavailable");
      assert.doesNotMatch(JSON.stringify(result.body), /internal database details|network unavailable/);
    }
  }
});

test("archive reads remain owner-scoped and support validated active/archive filters", async () => {
  let requestUrl;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url) => {
      requestUrl = new URL(url);
      return jsonResponse([]);
    }
  });
  const filters = [
    ["calendar-events", "deleted_at", "is.null"],
    ["task-subtasks", "archived_at", "is.null"],
    ["study-courses", "deleted_at", "is.null"],
    ["meal-logs", "deleted_at", "is.null"],
    ["financial-accounts", "deleted_at", "is.null"],
    ["finance-categories", "archived_at", "is.null"],
    ["budgets", "deleted_at", "is.null"],
    ["shopping-lists", "deleted_at", "is.null"],
    ["shopping-items", "archived_at", "is.null"]
  ];

  for (const [resource, field, expected] of filters) {
    const result = await handler(request("GET", resource));
    assert.equal(result.status, 200, resource);
    assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`, resource);
    assert.equal(requestUrl.searchParams.get(field), expected, resource);

    const archived = await handler(request("GET", resource, { query: { include_archived: "true" } }));
    assert.equal(archived.status, 200, `${resource} archived query`);
    assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`, resource);
    assert.equal(requestUrl.searchParams.get(field), field === "status" ? "eq.archived" : "not.is.null", resource);
  }

  const activeHabits = await handler(request("GET", "habits"));
  assert.equal(activeHabits.status, 200);
  assert.equal(requestUrl.searchParams.get("deleted_at"), "is.null");
  assert.equal(requestUrl.searchParams.get("status"), "neq.archived");
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);

  const archivedHabits = await handler(request("GET", "habits", { query: { include_archived: "true" } }));
  assert.equal(archivedHabits.status, 200);
  assert.equal(requestUrl.searchParams.get("or"), "(deleted_at.not.is.null,status.eq.archived)");
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);

  const activeTasks = await handler(request("GET", "tasks"));
  assert.equal(activeTasks.status, 200);
  assert.equal(requestUrl.searchParams.get("deleted_at"), "is.null");
  assert.equal(requestUrl.searchParams.get("status"), "neq.archived");
  const archivedTasks = await handler(request("GET", "tasks", { query: { include_archived: "true" } }));
  assert.equal(archivedTasks.status, 200);
  assert.equal(requestUrl.searchParams.get("or"), "(deleted_at.not.is.null,status.eq.archived)");
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
  const journeyId = "00000000-0000-4000-8000-000000000002";
  const subtasks = await handler(request("GET", "task-subtasks", { query: { journey_id: journeyId } }));
  assert.equal(subtasks.status, 200);
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal(requestUrl.searchParams.get("tasks.journey_id"), `eq.${journeyId}`);
  assert.equal(requestUrl.searchParams.get("select"), "*,tasks!inner(journey_id)");
  assert.equal((await handler(request("GET", "projects", { query: { include_archived: "1" } }))).status, 400);
  assert.equal((await handler(request("GET", "projects", { query: { include_archived: ["true"] } }))).status, 400);
});

test("task cursor and date filters remain owner-scoped and reject malformed ranges", async () => {
  let requestUrl;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url) => {
      requestUrl = new URL(url);
      return jsonResponse([]);
    }
  });
  const before = "00000000-0000-4000-8000-000000000003";
  const result = await handler(request("GET", "tasks", { query: {
    before_id: before, start_date_from: "2026-11-01", start_date_to: "2026-11-30"
  } }));
  assert.equal(result.status, 200);
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal(requestUrl.searchParams.get("id"), `lt.${before}`);
  assert.equal(requestUrl.searchParams.get("order"), "id.desc");
  assert.equal(requestUrl.searchParams.get("and"), "(start_date.gte.2026-11-01,start_date.lte.2026-11-30)");

  for (const query of [
    { before_id: "bad" },
    { before_id: "" },
    { id: before, before_id: before },
    { start_date_from: "2026-02-31", start_date_to: "2026-03-01" },
    { start_date_from: "2026-11-30", start_date_to: "2026-11-01" },
    { start_date_from: "2026-11-01" }
  ]) {
    assert.equal((await handler(request("GET", "tasks", { query }))).status, 400);
  }
  assert.equal((await handler(request("GET", "user-preferences", { query: { before_id: before } }))).status, 400);
  assert.equal((await handler(request("GET", "notes", { query: {
    start_date_from: "2026-11-01", start_date_to: "2026-11-30"
  } }))).status, 400);
});

test("all composite relationship cursors are validated and keep deterministic owner-scoped ordering", async () => {
  let requestUrl;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url) => {
      requestUrl = new URL(url);
      return jsonResponse([]);
    }
  });
  const goalId = "00000000-0000-4000-8000-000000000011";
  const projectId = "00000000-0000-4000-8000-000000000022";
  const relationships = [
    ["goal-project-links", "goal_id", "project_id"],
    ["goal-task-links", "goal_id", "task_id"],
    ["goal-habit-links", "goal_id", "habit_id"],
    ["note-goal-links", "note_id", "goal_id"],
    ["note-task-links", "note_id", "task_id"],
    ["note-project-links", "note_id", "project_id"]
  ];

  for (const [resource, firstField, secondField] of relationships) {
    const result = await handler(request("GET", resource, {
      query: { before_key_1: goalId, before_key_2: projectId, limit: "100" }
    }));
    assert.equal(result.status, 200, resource);
    assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
    assert.equal(requestUrl.searchParams.get("order"), `${firstField}.desc,${secondField}.desc`);
    assert.equal(requestUrl.searchParams.get("or"),
      `(${firstField}.lt.${goalId},and(${firstField}.eq.${goalId},${secondField}.lt.${projectId}))`);

    const invalid = [
      { before_key_1: goalId },
      { before_key_2: projectId },
      { before_key_1: "not-a-uuid", before_key_2: projectId },
      { before_key_1: goalId, before_key_2: projectId, before_id: projectId },
      { before_key_1: [goalId], before_key_2: projectId }
    ];
    for (const query of invalid) {
      const invalidResult = await handler(request("GET", resource, { query }));
      assert.equal(invalidResult.status, 400, `${resource}: ${JSON.stringify(query)}`);
    }
  }
  assert.equal((await handler(request("GET", "notes", {
    query: { before_key_1: goalId, before_key_2: projectId }
  }))).status, 400);
});

test("daily habit and calendar windows are validated and remain owner-scoped", async () => {
  let requestUrl;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url) => {
      requestUrl = new URL(url);
      return jsonResponse([]);
    }
  });

  const journeyId = "00000000-0000-4000-8000-000000000011";
  const habitRange = { journey_id: journeyId, local_date_from: "2026-10-23", local_date_to: "2026-11-21" };
  assert.equal((await handler(request("GET", "habit-records", { query: habitRange }))).status, 200);
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal(requestUrl.searchParams.get("and"), "(local_date.gte.2026-10-23,local_date.lte.2026-11-21)");
  assert.equal(requestUrl.searchParams.get("select"), "*,habits!inner(journey_id)");
  assert.equal(requestUrl.searchParams.get("habits.journey_id"), `eq.${journeyId}`);

  assert.equal((await handler(request("GET", "habit-revisions", { query: {
    journey_id: journeyId, effective_date_to: "2026-11-21"
  } }))).status, 200);
  assert.equal(requestUrl.searchParams.get("effective_date"), "lte.2026-11-21");
  assert.equal(requestUrl.searchParams.get("habits.journey_id"), `eq.${journeyId}`);

  const eventRange = { overlap_from: "2026-11-20T00:00:00.000Z", overlap_to: "2026-11-23T00:00:00.000Z" };
  assert.equal((await handler(request("GET", "calendar-events", { query: eventRange }))).status, 200);
  assert.equal(requestUrl.searchParams.get("and"),
    "(start_at.lt.2026-11-23T00:00:00.000Z,end_at.gt.2026-11-20T00:00:00.000Z)");

  const yearRange = {
    journey_id: journeyId,
    overlap_from: "2023-12-31T00:00:00.000Z", overlap_to: "2025-01-02T00:00:00.000Z",
    all_day_date_from: "2024-01-01", all_day_date_to: "2024-12-31"
  };
  assert.equal((await handler(request("GET", "calendar-events", { query: yearRange }))).status, 200);
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal(requestUrl.searchParams.get("journey_id"), `eq.${journeyId}`);
  assert.equal(requestUrl.searchParams.get("and"), null);
  assert.equal(requestUrl.searchParams.get("or"),
    "(and(all_day_start.is.null,start_at.lt.2025-01-02T00:00:00.000Z,end_at.gt.2023-12-31T00:00:00.000Z),and(all_day_start.lte.2024-12-31,all_day_end.gt.2024-01-01),and(recurrence_rule.not.is.null,start_at.lt.2025-01-02T00:00:00.000Z))");

  for (const [resource, query] of [
    ["habit-records", { journey_id: "" }],
    ["habit-records", { journey_id: [journeyId, journeyId] }],
    ["habit-records", { ...habitRange, local_date_from: ["2026-10-23", "2026-10-24"] }],
    ["habit-records", { local_date_from: "2026-11-22", local_date_to: "2026-11-21" }],
    ["habit-records", { local_date_from: "2025-01-01", local_date_to: "2026-11-21" }],
    ["habit-revisions", { effective_date_to: "2026-02-31" }],
    ["habits", { effective_date_to: "2026-11-21" }],
    ["tasks", habitRange],
    ["calendar-events", { overlap_from: "2026-02-31T00:00:00.000Z", overlap_to: eventRange.overlap_to }],
    ["calendar-events", { overlap_from: eventRange.overlap_to, overlap_to: eventRange.overlap_from }],
    ["calendar-events", { overlap_from: "2024-01-01T00:00:00.000Z", overlap_to: "2025-01-04T00:00:00.000Z" }],
    ["calendar-events", { ...yearRange, all_day_date_to: "2025-01-01" }],
    ["calendar-events", { ...yearRange, all_day_date_from: ["2024-01-01"] }],
    ["calendar-events", { ...yearRange, all_day_date_from: "2024-02-31" }],
    ["calendar-events", { ...eventRange, all_day_date_from: "2026-11-20" }],
    ["calendar-events", { all_day_date_from: "2026-11-20", all_day_date_to: "2026-11-21" }],
    ["habits", eventRange],
    ["habits", yearRange]
  ]) {
    assert.equal((await handler(request("GET", resource, { query }))).status, 400);
  }
});

test("module record ranges are validated per source column and remain owner-scoped", async () => {
  let requestUrl;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url) => {
      requestUrl = new URL(url);
      return jsonResponse([]);
    }
  });
  const journeyId = "00000000-0000-4000-8000-000000000011";
  const dates = { journey_id: journeyId, range_from: "2026-11-01", range_to: "2026-11-30" };
  const instants = { journey_id: journeyId, range_from: "2026-10-31T21:00:00.000Z", range_to: "2026-11-30T21:00:00.000Z" };
  for (const [resource, query, expected] of [
    ["habit-records", dates, "(local_date.gte.2026-11-01,local_date.lte.2026-11-30)"],
    ["daily-reflections", dates, "(local_date.gte.2026-11-01,local_date.lte.2026-11-30)"],
    ["prayer-records", dates, "(local_date.gte.2026-11-01,local_date.lte.2026-11-30)"],
    ["sleep-records", dates, "(wake_local_date.gte.2026-11-01,wake_local_date.lte.2026-11-30)"],
    ["study-sessions", instants, "(started_at.gte.2026-10-31T21:00:00.000Z,started_at.lt.2026-11-30T21:00:00.000Z)"],
    ["activity-sessions", instants, "(started_at.gte.2026-10-31T21:00:00.000Z,started_at.lt.2026-11-30T21:00:00.000Z)"],
    ["meal-logs", instants, "(occurred_at.gte.2026-10-31T21:00:00.000Z,occurred_at.lt.2026-11-30T21:00:00.000Z)"]
  ]) {
    assert.equal((await handler(request("GET", resource, { query }))).status, 200, resource);
    assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
    if (resource === "habit-records") {
      assert.equal(requestUrl.searchParams.get("select"), "*,habits!inner(journey_id)");
      assert.equal(requestUrl.searchParams.get("habits.journey_id"), `eq.${journeyId}`);
    } else assert.equal(requestUrl.searchParams.get("journey_id"), `eq.${journeyId}`);
    assert.equal(requestUrl.searchParams.get("and"), expected);
  }
  for (const [resource, query] of [
    ["daily-reflections", instants],
    ["meal-logs", dates],
    ["notes", dates],
    ["tasks", dates],
    ["daily-reflections", { range_from: "2026-11-30", range_to: "2026-11-01" }],
    ["daily-reflections", { range_from: "2025-01-01", range_to: "2026-11-30" }],
    ["daily-reflections", { range_from: "2026-11-01" }],
    ["daily-reflections", { range_from: ["2026-11-01"], range_to: "2026-11-30" }],
    ["daily-reflections", { ...dates, id: "00000000-0000-4000-8000-000000000012" }],
    ["meal-logs", { range_from: instants.range_to, range_to: instants.range_from }],
    ["meal-logs", { range_from: "2026-11-01T00:00:00Z", range_to: instants.range_to }],
    ["meal-logs", { range_from: "2024-01-01T00:00:00.000Z", range_to: "2025-01-05T00:00:00.000Z" }]
  ]) {
    assert.equal((await handler(request("GET", resource, { query }))).status, 400, `${resource} ${JSON.stringify(query)}`);
  }
});

test("habit progress updates use a verified database RPC and preserve version constraints", async () => {
  const id = "00000000-0000-4000-8000-000000000063";
  let url;
  let sent;
  let calls = 0;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (target, options) => {
      calls += 1;
      url = new URL(target);
      sent = JSON.parse(options.body);
      return jsonResponse([{ id, version: 2 }]);
    }
  });
  const query = { id, expected_version: "1" };
  assert.equal((await handler(request("PATCH", "habit-records", { query, body: { status: "completed" } }))).status, 200);
  assert.equal(url.pathname, "/rest/v1/rpc/update_habit_record");
  assert.equal(url.search, "");
  assert.deepEqual(sent, {
    p_record_id: id, p_expected_version: 1, p_set_status: true, p_status: "completed",
    p_set_amount: false, p_amount: null
  });
  assert.equal((await handler(request("PATCH", "habit-records", { query, body: { amount: null } }))).status, 200);
  assert.equal(sent.p_set_status, false);
  assert.equal(sent.p_set_amount, true);
  assert.equal(sent.p_amount, null);
  for (const body of [
    { habit_id: "00000000-0000-4000-8000-000000000030" },
    { local_date: "2026-11-20" },
    { recorded_at: "2026-11-20T00:00:00Z" }
  ]) {
    assert.equal((await handler(request("PATCH", "habit-records", { query, body }))).status, 400);
  }
  assert.equal(calls, 2);
});

test("habit record creation uses the verified database identity and a fixed validation RPC", async () => {
  let url;
  let sent;
  let calls = 0;
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (target, options) => {
      calls += 1;
      url = new URL(target);
      sent = JSON.parse(options.body);
      assert.equal(options.headers.authorization, "Bearer test-database-token-a");
      return jsonResponse([{ id: "00000000-0000-4000-8000-000000000063" }]);
    }
  });
  const body = {
    habit_id: "00000000-0000-4000-8000-000000000030",
    local_date: "2026-11-21", status: "partial", amount: 0.5
  };
  assert.equal((await handler(request("POST", "habit-records", { body }))).status, 201);
  assert.equal(url.pathname, "/rest/v1/rpc/create_habit_record");
  assert.equal(url.search, "");
  assert.deepEqual(sent, {
    p_habit_id: body.habit_id, p_local_date: body.local_date, p_status: body.status, p_amount: body.amount
  });
  assert.equal((await handler(request("POST", "habit-records", { body: { ...body, recorded_at: "2026-11-21T00:00:00Z" } }))).status, 400);
  assert.equal(calls, 1);
});

test("duplicate daily habit records return a conflict instead of a second success", async () => {
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async () => jsonResponse({ code: "23505" }, 409)
  });
  const result = await handler(request("POST", "habit-records", { body: {
    habit_id: "00000000-0000-4000-8000-000000000030",
    local_date: "2026-11-21",
    status: "completed"
  } }));
  assert.equal(result.status, 409);
  assert.equal(result.body.error.code, "version_conflict");
});

test("database habit version conflicts retain the API conflict contract", async () => {
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async () => jsonResponse({ code: "40001" }, 409)
  });
  const result = await handler(request("PATCH", "habit-records", {
    query: { id: "00000000-0000-4000-8000-000000000063", expected_version: "1" },
    body: { status: "completed" }
  }));
  assert.equal(result.status, 409);
  assert.equal(result.body.error.code, "version_conflict");
});

test("create forces the verified owner and rejects attempts to supply ownership", async () => {
  const provider = createTestIdentityProvider();
  let posted;
  const handler = await createHandler({
    provider,
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (_url, options) => {
      posted = JSON.parse(options.body);
      return jsonResponse([posted], 201);
    }
  });
  const created = await handler(request("POST", "notes", { body: { kind: "note", title: "Test", body: "Body" } }));
  assert.equal(created.status, 201);
  assert.equal(posted.owner_id, userA);

  const spoofed = await handler(request("POST", "notes", { body: { owner_id: "00000000-0000-4000-8000-000000000002", kind: "note", body: "x" } }));
  assert.equal(spoofed.status, 400);
  assert.equal(spoofed.body.error.code, "owner_fields_are_server_managed");
  for (const key of ["user_id", "mihwer_user_id", "mihwar_user_id"]) {
    const forged = await handler(request("POST", "notes", { body: { [key]: userA, kind: "note", body: "x" } }));
    assert.equal(forged.status, 400);
    assert.equal(forged.body.error.code, "owner_fields_are_server_managed");
  }
});

test("updates require an expected version and report conflicts without overwriting", async () => {
  const provider = createTestIdentityProvider();
  let requestUrl;
  const handler = await createHandler({
    provider,
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url) => {
      requestUrl = new URL(url);
      return jsonResponse([]);
    }
  });
  const result = await handler(request("PATCH", "tasks", {
    query: { id: "00000000-0000-4000-8000-000000000003", expected_version: "2" },
    body: { title: "Updated" }
  }));
  assert.equal(result.status, 409);
  assert.equal(result.body.error.code, "version_conflict");
  assert.equal(requestUrl.searchParams.get("version"), "eq.2");
});

test("owner-keyed preferences can be version-updated without a client-selected profile id", async () => {
  const provider = createTestIdentityProvider();
  let requestUrl;
  const handler = await createHandler({
    provider,
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url) => {
      requestUrl = new URL(url);
      return jsonResponse([{ owner_id: userA, locale: "ar", version: 3 }]);
    }
  });
  const result = await handler(request("PATCH", "user-preferences", {
    query: { expected_version: "2" },
    body: { locale: "ar" }
  }));
  assert.equal(result.status, 200);
  assert.equal(requestUrl.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal(requestUrl.searchParams.get("version"), "eq.2");
  assert.equal(requestUrl.searchParams.has("id"), false);
});

test("account preferences use the verified owner despite cross-account query and body attempts", async () => {
  const userB = "00000000-0000-4000-8000-000000000002";
  const seen = [];
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async identity => ({ id: identity.mihwarUserId, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url, options) => {
      seen.push({ url: new URL(url), options });
      return jsonResponse([{ owner_id: new URL(url).searchParams.get("owner_id").slice(3), version: 2 }]);
    }
  });
  const read = await handler(request("GET", "user-preferences", { query: { owner_id: userB, user_id: userB } }));
  assert.equal(read.status, 200);
  assert.equal(seen[0].url.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal(seen[0].url.searchParams.has("user_id"), false);
  const forged = await handler(request("PATCH", "user-preferences", {
    query: { expected_version: "1" }, body: { owner_id: userB, locale: "en" }
  }));
  assert.equal(forged.status, 400);
  assert.equal(seen.length, 1);
  const other = await handler(request("PATCH", "user-preferences", {
    token: "test-token-user-b", query: { expected_version: "1", owner_id: userA }, body: { locale: "en" }
  }));
  assert.equal(other.status, 200);
  assert.equal(seen[1].url.searchParams.get("owner_id"), `eq.${userB}`);
  assert.equal(seen[1].url.searchParams.get("version"), "eq.1");
});

test("sensitive-data deletion uses fixed owner-derived health and prayer RPCs only", async () => {
  const provider = createTestIdentityProvider();
  const calls = [];
  const handler = await createHandler({
    provider,
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options });
      return jsonResponse(2);
    }
  });
  for (const [resource, rpc] of [
    ["delete-prayer-records", "delete_own_prayer_records"],
    ["delete-health-records", "delete_own_health_records"]
  ]) {
    const result = await handler(request("POST", resource, { body: { owner_id: "spoof" } }));
    assert.equal(result.status, 200);
    assert.equal(result.body.data, 2);
    assert.equal(calls.at(-1).url.pathname, `/rest/v1/rpc/${rpc}`);
    assert.equal(calls.at(-1).options.body, "{}");
    assert.equal(calls.at(-1).options.headers.authorization, "Bearer test-database-token-a");
    assert.equal(calls.at(-1).url.searchParams.has("p_owner_id"), false);
  }
  assert.equal(calls.length, 2);
  assert.equal((await handler(request("GET", "delete-prayer-records"))).status, 405);
});

test("financial writes, attachment writes, hard deletes, and unknown resources are denied", async () => {
  const provider = createTestIdentityProvider();
  const handler = await createHandler({
    provider,
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async () => jsonResponse([])
  });
  assert.equal((await handler(request("POST", "financial-transactions", { body: { amount: 10 } }))).status, 403);
  assert.equal((await handler(request("POST", "attachments", { body: { object_key: "x" } }))).status, 403);
  assert.equal((await handler(request("DELETE", "tasks"))).status, 405);
  assert.equal((await handler(request("GET", "arbitrary-table"))).status, 404);
  assert.equal(RESOURCES["financial-transactions"].mode, "read-only");
});

test("legacy module resources preserve soft archives and subscription recurrence RPC ownership", async () => {
  const provider = createTestIdentityProvider();
  const calls = [];
  const handler = await createHandler({
    provider,
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwar.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options });
      return jsonResponse([{ id: "occurrence", owner_id: userA, status: "due", version: 1 }]);
    }
  });
  assert.equal((await handler(request("GET", "notes"))).status, 200);
  assert.equal(calls.at(-1).url.searchParams.get("deleted_at"), "is.null");
  assert.equal(calls.at(-1).url.searchParams.get("include_archived"), null);
  assert.equal(calls.at(-1).url.searchParams.get("owner_id"), `eq.${userA}`);
  assert.equal((await handler(request("GET", "shopping-items"))).status, 200);
  assert.equal(calls.at(-1).url.searchParams.get("archived_at"), "is.null");

  const subscriptionId = "00000000-0000-4000-8000-000000000022";
  assert.equal((await handler(request("POST", "subscription-occurrences", {
    body: { subscription_id: subscriptionId }
  }))).status, 201);
  assert.equal(calls.at(-1).url.pathname, "/rest/v1/rpc/create_own_subscription_occurrence");
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), { p_subscription_id: subscriptionId });
  assert.equal(Object.hasOwn(JSON.parse(calls.at(-1).options.body), "owner_id"), false);

  const occurrenceId = "00000000-0000-4000-8000-000000000023";
  assert.equal((await handler(request("PATCH", "subscription-occurrences", {
    query: { id: occurrenceId, expected_version: "4" }, body: { status: "paid" }
  }))).status, 200);
  assert.equal(calls.at(-1).url.pathname, "/rest/v1/rpc/transition_own_subscription_occurrence");
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), {
    p_occurrence_id: occurrenceId, p_expected_version: 4, p_status: "paid"
  });
  assert.equal((await handler(request("POST", "subscription-occurrences", {
    body: { subscription_id: subscriptionId, owner_id: "forged" }
  }))).status, 400);
  assert.equal(RESOURCES["subscription-occurrences"].mode, "read-write");
});

test("journey locations, paths, and stations filter and archive through their declared lifecycle columns", async () => {
  const calls = [];
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwer.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options });
      return jsonResponse(options.method === "PATCH"
        ? [{ id: "00000000-0000-4000-8000-000000000022", owner_id: userA, version: 2 }]
        : []);
    }
  });
  const resources = [
    ["locations", "deleted_at"],
    ["paths", "archived_at"],
    ["stations", "deleted_at"]
  ];
  for (const [resource, lifecycle] of resources) {
    assert.equal((await handler(request("GET", resource, { query: { journey_id: "00000000-0000-4000-8000-000000000033" } }))).status, 200);
    assert.equal(calls.at(-1).url.searchParams.get("owner_id"), `eq.${userA}`);
    assert.equal(calls.at(-1).url.searchParams.get("journey_id"), "eq.00000000-0000-4000-8000-000000000033");
    assert.equal(calls.at(-1).url.searchParams.get(lifecycle), "is.null");

    assert.equal((await handler(request("GET", resource, { query: { include_archived: "true" } }))).status, 200);
    assert.equal(calls.at(-1).url.searchParams.get(lifecycle), "not.is.null");

    const updated = await handler(request("PATCH", resource, {
      query: { id: "00000000-0000-4000-8000-000000000022", expected_version: "1" },
      body: { [lifecycle]: "2026-11-23T12:00:00.000Z" }
    }));
    assert.equal(updated.status, 200);
    assert.equal(calls.at(-1).url.searchParams.get("owner_id"), `eq.${userA}`);
    assert.equal(calls.at(-1).url.searchParams.get("version"), "eq.1");
    assert.equal(JSON.parse(calls.at(-1).options.body)[lifecycle], "2026-11-23T12:00:00.000Z");
  }
});

test("every registered resource enforces its declared operation mode and verified owner", async () => {
  const calls = [];
  const handler = await createHandler({
    provider: createTestIdentityProvider(),
    profileResolver: async () => ({ id: userA, status: "active" }),
    env: { MIHWAR_SUPABASE_URL: "https://mihwer.test.invalid", MIHWAR_SUPABASE_ANON_KEY: "public-test-key" },
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options });
      return jsonResponse([]);
    }
  });
  const recordId = "00000000-0000-4000-8000-000000000022";
  const subscriptionId = "00000000-0000-4000-8000-000000000023";
  const requestBody = resource => {
    if (resource === "subscription-occurrences") return { subscription_id: subscriptionId };
    if (resource === "habit-records") {
      return { habit_id: recordId, local_date: "2026-11-23", status: "completed", amount: 1 };
    }
    return { status: "active" };
  };
  const patchBody = resource => {
    if (resource === "subscription-occurrences") return { status: "paid" };
    if (resource === "habit-records") return { status: "completed" };
    if (resource === "user-preferences") return { locale: "en" };
    return { status: "active" };
  };

  for (const [resource, config] of Object.entries(RESOURCES)) {
    if (config.mode === "rpc") {
      assert.equal((await handler(request("GET", resource))).status, 405, `${resource} GET`);
      assert.equal((await handler(request("POST", resource, { body: {} }))).status, 200, `${resource} POST`);
      assert.equal((await handler(request("PATCH", resource))).status, 405, `${resource} PATCH`);
    } else {
      assert.equal((await handler(request("GET", resource))).status, 200, `${resource} GET`);
      assert.equal(calls.at(-1).url.searchParams.get("owner_id"), `eq.${userA}`, `${resource} owner scope`);

      const post = await handler(request("POST", resource, { body: requestBody(resource) }));
      assert.equal(post.status, config.mode === "read-only" ? 403 : 201, `${resource} POST`);
      if (config.mode !== "read-only") {
        const call = calls.at(-1);
        if (resource === "habit-records" || resource === "subscription-occurrences") {
          assert.match(call.url.pathname, /^\/rest\/v1\/rpc\//, `${resource} must use its fixed RPC`);
          assert.ok(call.options.headers.authorization.startsWith("Bearer "), `${resource} RPC identity`);
          assert.equal(Object.hasOwn(JSON.parse(call.options.body), "owner_id"), false, `${resource} RPC owner`);
        } else {
          assert.equal(call.url.searchParams.get("owner_id"), `eq.${userA}`, `${resource} write scope`);
          assert.equal(JSON.parse(call.options.body).owner_id, userA, `${resource} owner must come from verified identity`);
        }
      }

      const patchQuery = {
        expected_version: "1",
        ...(config.ownerKeyed ? {} : { id: recordId })
      };
      const patch = await handler(request("PATCH", resource, {
        query: patchQuery,
        body: patchBody(resource)
      }));
      assert.equal(patch.status, config.mode === "read-write" ? 409 : 403, `${resource} PATCH`);
    }
    assert.equal((await handler(request("DELETE", resource))).status, 405, `${resource} hard DELETE`);
  }
});

test("production handler rejects access when Sarh-linked identity is unconfigured", async () => {
  const handler = await createHandler({
    provider: new SarhIdentityProvider({ env: {} }),
    profileResolver: async () => ({ id: userA, status: "active" })
  });
  const result = await handler(request("GET", "tasks"));
  assert.equal(result.status, 503);
  assert.equal(result.body.error.code, "identity_provider_unavailable");
});

test("initial migration declares owner-scoped tables and fail-closed RLS guards", () => {
  const migration = readFileSync(join(__dirname, "../supabase/migrations/20261120210000_mihwar_core.sql"), "utf8");
  const declarations = [...migration.matchAll(/create table public\.([a-z_]+)\s*\(([\s\S]*?)\n\);/gi)];
  assert.equal(declarations.length, 47);
  for (const [, table, definition] of declarations) {
    if (table === "mihwer_users") {
      assert.match(definition, /\bid\s+uuid\s+primary key\b/);
    } else {
      assert.match(definition, /\bowner_id\s+uuid\b/, `${table} must carry an owner principal`);
    }
  }
  assert.match(migration, /auth\.jwt\(\)\s*->>\s*'mihwer_user_id'/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /force row level security/);
  assert.match(migration, /return null;/);
  assert.match(migration, /grant select, insert, update, delete on table public\.prayer_records/);
  assert.match(migration, /prayer_recording_consent_at is not null/);
});

test("trial access migration gates protected rows and stores only activation hashes", () => {
  const migration = readFileSync(join(__dirname, "../supabase/migrations/20261121210000_trial_access.sql"), "utf8");
  const currentPolicy = readFileSync(join(__dirname, "../supabase/migrations/202612020001_trial_48_hours.sql"), "utf8");
  assert.match(migration, /trial_started_at\s*\+\s*interval '72 hours'/);
  assert.match(currentPolicy, /trial_started_at\s*\+\s*interval '48 hours'/);
  assert.doesNotMatch(currentPolicy, /interval '72 hours'/);
  assert.match(migration, /mihwer_private\.access_status\(principal\) not in \('trial_active', 'activated'\)/);
  assert.match(migration, /code_hash bytea not null unique check \(octet_length\(code_hash\) = 32\)/);
  assert.match(migration, /update public\.activation_codes c[\s\S]*c\.use_count < c\.max_uses/);
  assert.match(migration, /max_uses/);
  assert.match(migration, /revoke all on table public\.user_access, public\.activation_codes, public\.activation_redemptions/);
  assert.doesNotMatch(migration, /\bcode\s+text\b/i);
});

test("signed uploads are staged and promoted under the unchanged strict private-storage guard", () => {
  const migrations = join(__dirname, "../supabase/migrations");
  const strictGuard = readFileSync(join(migrations, "202612020002_private_storage_trial_guard.sql"));
  assert.equal(
    require("node:crypto").createHash("sha256").update(strictGuard).digest("hex"),
    "e58dbe12aa55c48f4bbf7db5b66495260a44b1cd2ca9390210f02d2747721ce5"
  );
  const staging = readFileSync(join(migrations, "20261202130000_attachment_upload_staging.sql"), "utf8");
  assert.doesNotMatch(staging, /function mihwer_private\.access_status/);
  assert.doesNotMatch(staging, /(create|drop|alter)\b[^;]*(enforce_storage_write_access|mihwer_private_storage_write_guard)/i);
  assert.doesNotMatch(staging, /\w+\.verified_until/);
  assert.match(staging, /'mihwer-upload-staging',\s*false,\s*20971520/);
  assert.match(staging, /a\.state = 'pending'[\s\S]*a\.created_at \+ interval '2 hours' > statement_timestamp\(\)/);
  assert.match(staging, /snapshot\.trial_started_at \+ interval '48 hours' > statement_timestamp\(\)/);
  assert.match(staging, /mihwer_staging_object_insert[\s\S]*mihwer_private\.current_user_id\(\)/);
  assert.match(staging, /with check \(owner_id = mihwer_private\.read_user_id\(\) and state = 'failed'\)/);
  assert.match(staging, /old\.state <> 'pending' or new\.state <> 'failed'/);
  assert.doesNotMatch(staging, /interval '(72|24) hours'/);
});

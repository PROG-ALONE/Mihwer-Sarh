"use strict";

process.env.NODE_ENV = "test";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { IdentityError, createTestIdentityProvider } = require("./_lib/identity");
const { createAttachmentHandler, BUCKET, STAGING_BUCKET, MAX_FILE_SIZE } = require("./_lib/mihwar-attachments");

const ownerA = "00000000-0000-4000-8000-000000000001";
const ownerB = "00000000-0000-4000-8000-000000000002";
const noteId = "00000000-0000-4000-8000-000000000003";
const attachmentId = "00000000-0000-4000-8000-000000000004";
const baseUrl = "https://mihwar.test.invalid";
const publicKey = "public-test-key";

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
}

function makeHarness({
  bytes = Buffer.from("safe text file"), id = attachmentId, failReadyPatch = false,
  autoUpload = true, permissionsByCall = null, moveStatus = null, failIdentityCall = null
} = {}) {
  const rows = new Map();
  const links = [];
  const storageCalls = [];
  const objects = new Map();
  let uploadedBytes = bytes;
  let identityCalls = 0;
  const baseProvider = createTestIdentityProvider();
  const provider = {
    async verifyIdentity(token) {
      const identity = await baseProvider.verifyIdentity(token);
      if (failIdentityCall === identityCalls) {
        identityCalls += 1;
        throw new IdentityError("sarh_access_unavailable", 503);
      }
      const permissions = permissionsByCall?.[Math.min(identityCalls, permissionsByCall.length - 1)];
      identityCalls += 1;
      return permissions ? Object.freeze({ ...identity, permissions }) : identity;
    }
  };
  const notFound = () => jsonResponse({ statusCode: "404", error: "not_found", message: "Object not found" }, 400);
  const objectRef = pathname => {
    const match = pathname.match(/^\/storage\/v1\/object\/(?:(?:authenticated|sign|upload\/sign)\/)?([^/]+)\/(.+)$/);
    return match ? `${match[1]}/${decodeURIComponent(match[2])}` : null;
  };
  const fetchImpl = async (input, options = {}) => {
    const url = new URL(input);
    const method = options.method || "GET";
    if (url.pathname === "/rest/v1/notes") {
      return jsonResponse(url.searchParams.get("id") === `eq.${noteId}` &&
        url.searchParams.get("owner_id") === `eq.${ownerA}` ? [{ id: noteId }] : []);
    }
    if (url.pathname === "/rest/v1/attachments") {
      if (method === "POST") {
        const row = JSON.parse(options.body);
        const saved = { created_at: "2026-11-22T00:00:00.000Z", ...row };
        rows.set(saved.id, saved);
        return jsonResponse([saved], 201);
      }
      if (method === "GET") {
        const id = url.searchParams.get("id")?.slice(3);
        const ownerId = url.searchParams.get("owner_id")?.slice(3);
        if (id) {
          const row = rows.get(id);
          return jsonResponse(row && row.owner_id === ownerId ? [{ ...row }] : []);
        }
        const cursor = url.searchParams.get("or")?.match(/^\(created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([^)]+)\)\)$/);
        const listed = [...rows.values()].filter(row =>
          row.owner_id === ownerId &&
          row.state === url.searchParams.get("state")?.slice(3) &&
          (url.searchParams.get("deleted_at") === "is.null" ? !row.deleted_at : true)
        ).filter(row => !cursor || Date.parse(row.created_at) < Date.parse(cursor[1]) ||
          Date.parse(row.created_at) === Date.parse(cursor[2]) && row.id < cursor[3])
          .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id.localeCompare(a.id))
          .slice(0, Number(url.searchParams.get("limit") || 100));
        return jsonResponse(listed.map(row => ({ ...row })));
      }
      if (method === "PATCH") {
        const row = rows.get(url.searchParams.get("id")?.slice(3));
        if (failReadyPatch && row?.state === "pending" && JSON.parse(options.body).state === "ready") {
          return jsonResponse({ message: "simulated database outage" }, 503);
        }
        if (!row || row.owner_id !== url.searchParams.get("owner_id")?.slice(3) ||
            row.state !== url.searchParams.get("state")?.slice(3) || row.deleted_at) {
          return jsonResponse([]);
        }
        Object.assign(row, JSON.parse(options.body));
        return jsonResponse([{ ...row }]);
      }
    }
    if (url.pathname === "/rest/v1/attachment_links") {
      if (method === "POST") {
        const link = JSON.parse(options.body);
        links.push(link);
        return jsonResponse([link], 201);
      }
      if (method === "GET") return jsonResponse(links.filter(link =>
        link.attachment_id === url.searchParams.get("attachment_id")?.slice(3) &&
        link.owner_id === url.searchParams.get("owner_id")?.slice(3)));
    }
    if (url.pathname.includes("/storage/v1/object/")) {
      storageCalls.push({ method, pathname: url.pathname, headers: options.headers || {}, body: options.body });
      if (url.pathname === "/storage/v1/object/move" && method === "POST") {
        const move = JSON.parse(options.body);
        if (moveStatus) return jsonResponse({ statusCode: String(moveStatus), error: "denied" }, moveStatus);
        const source = `${move.bucketId}/${move.sourceKey}`;
        if (!objects.has(source)) return notFound();
        objects.set(`${move.destinationBucket}/${move.destinationKey}`, objects.get(source));
        objects.delete(source);
        return jsonResponse({ message: "Successfully moved" });
      }
      const ref = objectRef(url.pathname);
      if (url.pathname.includes("/object/upload/sign/")) {
        if (autoUpload) objects.set(ref, () => uploadedBytes);
        return jsonResponse({
          url: `${url.pathname.replace("/storage/v1", "")}?token=upload-token`,
          token: "upload-token"
        });
      }
      if (url.pathname.includes("/object/authenticated/") && method === "GET") {
        if (!objects.has(ref)) return notFound();
        const content = objects.get(ref)();
        return new Response(content, { status: 200, headers: { "content-length": String(content.length) } });
      }
      if (url.pathname.includes("/object/sign/") && method === "POST") {
        return jsonResponse({ signedURL: `${url.pathname.replace("/storage/v1", "")}?token=download-token` });
      }
      if (method === "DELETE") {
        if (!objects.delete(ref)) return notFound();
        return new Response(null, { status: 200 });
      }
    }
    throw new Error(`unexpected request ${method} ${url.pathname}`);
  };
  const handler = createAttachmentHandler({
    provider,
    env: { MIHWAR_SUPABASE_URL: baseUrl, MIHWAR_SUPABASE_ANON_KEY: publicKey },
    fetchImpl,
    profileResolver: async identity => ({ id: identity.mihwarUserId, status: "active" }),
    makeId: () => id,
    now: () => "2026-11-22T00:00:00.000Z"
  });
  const request = (method, {
    action, body, id: queryId, limit, beforeCreatedAt, beforeId, token = "test-token-user-a"
  } = {}) => ({
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    query: {
      ...(action ? { action } : {}),
      ...(queryId ? { id: queryId } : {}),
      ...(limit ? { limit } : {}),
      ...(beforeCreatedAt ? { before_created_at: beforeCreatedAt } : {}),
      ...(beforeId ? { before_id: beforeId } : {})
    },
    body
  });
  return {
    handler, request, rows, links, storageCalls, objects,
    identityCalls: () => identityCalls,
    setBytes: value => { uploadedBytes = value; }
  };
}

function preparedBody(bytes, contentType = "text/plain") {
  return {
    content_type: contentType,
    byte_size: bytes.length,
    checksum: createHash("sha256").update(bytes).digest("hex"),
    note_id: noteId
  };
}

test("attachment lifecycle uploads only to generated owner paths and persists verified metadata", async () => {
  const bytes = Buffer.from("safe text file");
  const harness = makeHarness({ bytes });
  const prepared = await harness.handler(harness.request("POST", {
    action: "prepare", body: preparedBody(bytes)
  }));
  assert.equal(prepared.status, 201);
  assert.equal(prepared.body.data.id, attachmentId);
  assert.equal(prepared.body.data.upload_url, `${baseUrl}/storage/v1/object/upload/sign/${STAGING_BUCKET}/${ownerA}/${attachmentId}.txt?token=upload-token`);
  assert.equal(harness.rows.get(attachmentId).owner_id, ownerA);
  assert.equal(harness.rows.get(attachmentId).object_key, `${ownerA}/${attachmentId}.txt`);
  assert.deepEqual(harness.links, [{ owner_id: ownerA, attachment_id: attachmentId, note_id: noteId }]);

  const finalized = await harness.handler(harness.request("POST", {
    action: "finalize", body: { id: attachmentId }
  }));
  assert.equal(finalized.status, 200);
  assert.equal(harness.rows.get(attachmentId).state, "ready");
  assert.equal(harness.storageCalls.filter(call => call.method === "DELETE").length, 0);
  assert.equal(harness.objects.has(`${STAGING_BUCKET}/${ownerA}/${attachmentId}.txt`), false);
  assert.equal(harness.objects.has(`${BUCKET}/${ownerA}/${attachmentId}.txt`), true);
  const move = harness.storageCalls.find(call => call.pathname === "/storage/v1/object/move");
  assert.deepEqual(JSON.parse(move.body), {
    bucketId: STAGING_BUCKET,
    sourceKey: `${ownerA}/${attachmentId}.txt`,
    destinationBucket: BUCKET,
    destinationKey: `${ownerA}/${attachmentId}.txt`
  });
  assert.equal(harness.identityCalls(), 3, "prepare + finalize + live revalidation before promotion");

  const listing = await harness.handler(harness.request("GET", { limit: "100" }));
  assert.equal(listing.status, 200);
  assert.deepEqual(listing.body.data.map(row => row.id), [attachmentId]);
  const otherOwnerListing = await harness.handler(harness.request("GET", {
    limit: "100",
    token: "test-token-user-b"
  }));
  assert.deepEqual(otherOwnerListing.body.data, []);
  const metadata = await harness.handler(harness.request("GET", {
    action: "metadata",
    id: attachmentId
  }));
  assert.deepEqual(metadata.body.data, {
    id: attachmentId,
    content_type: "text/plain",
    byte_size: bytes.length,
    state: "ready",
    deleted_at: null
  });

  const download = await harness.handler(harness.request("GET", { id: attachmentId }));
  assert.equal(download.status, 200);
  assert.equal(download.body.data.expires_in, 60);
  assert.match(download.body.data.download_url, /token=download-token/);

  const removed = await harness.handler(harness.request("DELETE", { id: attachmentId }));
  assert.equal(removed.status, 200);
  assert.equal(removed.body.data.deleted, true);
  assert.equal(harness.rows.get(attachmentId).state, "deleted");
  assert.equal(harness.rows.get(attachmentId).deleted_at, "2026-11-22T00:00:00.000Z");
  assert.equal(harness.storageCalls.filter(call => call.method === "DELETE").length, 1);
  const hiddenAfterDelete = await harness.handler(harness.request("GET", { limit: "100" }));
  assert.deepEqual(hiddenAfterDelete.body.data, []);
});

test("attachment metadata listing validates bounds", async () => {
  const harness = makeHarness();
  const invalid = await harness.handler(harness.request("GET", { limit: "101" }));
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, "invalid_limit");
  assert.equal(harness.storageCalls.length, 0);
});

test("attachment list uses a validated stable cursor across equal timestamps", async () => {
  const harness = makeHarness();
  for (let index = 1; index <= 101; index += 1) {
    const id = `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
    harness.rows.set(id, {
      id, owner_id: ownerA, content_type: "text/plain", byte_size: 1, checksum: "a".repeat(64),
      state: "ready", deleted_at: null, created_at: "2026-11-22T00:00:00.000000Z"
    });
  }
  const first = await harness.handler(harness.request("GET", { limit: "100" }));
  assert.equal(first.status, 200);
  assert.equal(first.body.data.length, 100);
  const last = first.body.data.at(-1);
  const second = await harness.handler(harness.request("GET", {
    limit: "100", beforeCreatedAt: last.created_at, beforeId: last.id
  }));
  assert.equal(second.status, 200);
  assert.equal(second.body.data.length, 1);
  assert.notEqual(first.body.data[0].id, second.body.data[0].id);

  const missingCursorPart = await harness.handler(harness.request("GET", {
    beforeCreatedAt: last.created_at
  }));
  assert.equal(missingCursorPart.status, 400);
  const malformedCursor = await harness.handler(harness.request("GET", {
    beforeCreatedAt: "2026-02-31T00:00:00Z", beforeId: last.id
  }));
  assert.equal(malformedCursor.status, 400);
});

test("invalid metadata and oversized uploads are rejected before creating storage access", async () => {
  const harness = makeHarness();
  const invalidType = await harness.handler(harness.request("POST", {
    action: "prepare", body: { ...preparedBody(Buffer.from("x")), content_type: "application/javascript" }
  }));
  const oversized = await harness.handler(harness.request("POST", {
    action: "prepare", body: { ...preparedBody(Buffer.from("x")), byte_size: MAX_FILE_SIZE + 1 }
  }));
  assert.equal(invalidType.status, 400);
  assert.equal(oversized.status, 400);
  assert.equal(harness.rows.size, 0);
  assert.equal(harness.storageCalls.length, 0);
});

test("finalization rejects content that does not match the declared type and checksum and cleans it up", async () => {
  const declaredBytes = Buffer.from("declared as text");
  const harness = makeHarness({ bytes: Buffer.from("%PDF-1.7 forged content") });
  const prepared = await harness.handler(harness.request("POST", {
    action: "prepare", body: preparedBody(declaredBytes)
  }));
  assert.equal(prepared.status, 201);
  const finalized = await harness.handler(harness.request("POST", {
    action: "finalize", body: { id: attachmentId }
  }));
  assert.equal(finalized.status, 400);
  assert.equal(finalized.body.error.code, "file_validation_failed");
  assert.equal(harness.rows.get(attachmentId).state, "failed");
  assert.equal(harness.rows.get(attachmentId).deleted_at, "2026-11-22T00:00:00.000Z");
  assert.equal(harness.objects.size, 0);
  assert.equal(harness.storageCalls.some(call => call.pathname === "/storage/v1/object/move"), false);
});

test("finalization cleans the uploaded object if metadata cannot be persisted", async () => {
  const bytes = Buffer.from("safe text file");
  const harness = makeHarness({ bytes, failReadyPatch: true });
  const prepared = await harness.handler(harness.request("POST", {
    action: "prepare", body: preparedBody(bytes)
  }));
  assert.equal(prepared.status, 201);
  const finalized = await harness.handler(harness.request("POST", {
    action: "finalize", body: { id: attachmentId }
  }));
  assert.equal(finalized.status, 502);
  assert.equal(finalized.body.error.code, "metadata_persistence_failed");
  assert.equal(harness.rows.get(attachmentId).state, "failed");
  assert.equal(harness.objects.size, 0);
});

test("attachment identifiers are always constrained to the verified owner", async () => {
  const harness = makeHarness();
  harness.rows.set(attachmentId, {
    id: attachmentId, owner_id: ownerB, object_key: `${ownerB}/${attachmentId}.txt`,
    content_type: "text/plain", byte_size: 1, checksum: "0".repeat(64), state: "ready"
  });
  const result = await harness.handler(harness.request("GET", { id: attachmentId }));
  assert.equal(result.status, 404);
  assert.equal(harness.storageCalls.length, 0);
});

test("attachment endpoints fail closed without a verified session", async () => {
  const harness = makeHarness();
  const result = await harness.handler(harness.request("POST", {
    action: "prepare", body: preparedBody(Buffer.from("x")), token: null
  }));
  assert.equal(result.status, 401);
  assert.equal(harness.rows.size, 0);
  assert.equal(harness.storageCalls.length, 0);
});

test("attachment links cannot be created for notes not owned by the verified user", async () => {
  const harness = makeHarness();
  const result = await harness.handler(harness.request("POST", {
    action: "prepare",
    body: { ...preparedBody(Buffer.from("safe text file")), note_id: "00000000-0000-4000-8000-000000000099" }
  }));
  assert.equal(result.status, 404);
  assert.equal(harness.rows.size, 0);
  assert.equal(harness.links.length, 0);
});

const writeAccess = ["data:read", "data:write"];
const readOnlyAccess = ["data:read"];

async function prepareAndUpload(harness, bytes = Buffer.from("safe text file")) {
  const prepared = await harness.handler(harness.request("POST", { action: "prepare", body: preparedBody(bytes) }));
  assert.equal(prepared.status, 201);
  return prepared;
}

test("finalize revalidates entitlement live and refuses promotion when it was lost during upload", async () => {
  const harness = makeHarness({ permissionsByCall: [writeAccess, writeAccess, readOnlyAccess] });
  await prepareAndUpload(harness);
  const finalized = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(finalized.status, 403);
  assert.equal(finalized.body.error.code, "forbidden");
  assert.equal(harness.rows.get(attachmentId).state, "failed");
  assert.equal(harness.objects.size, 0, "staged bytes are removed and nothing reaches the private bucket");
  assert.equal(harness.storageCalls.some(call => call.pathname === "/storage/v1/object/move"), false);
});

test("finalize keeps staged bytes for retry when live revalidation is unavailable", async () => {
  const harness = makeHarness({ failIdentityCall: 2 });
  await prepareAndUpload(harness);
  const unavailable = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(unavailable.status, 503);
  assert.equal(harness.rows.get(attachmentId).state, "pending");
  assert.equal(harness.objects.has(`${STAGING_BUCKET}/${ownerA}/${attachmentId}.txt`), true);
  assert.equal(harness.objects.has(`${BUCKET}/${ownerA}/${attachmentId}.txt`), false);
  const retried = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(retried.status, 200);
  assert.equal(harness.rows.get(attachmentId).state, "ready");
  assert.equal(harness.objects.has(`${BUCKET}/${ownerA}/${attachmentId}.txt`), true);
});

test("a strict-guard rejection during promotion fails closed and leaves no objects", async () => {
  const harness = makeHarness({ moveStatus: 403 });
  await prepareAndUpload(harness);
  const finalized = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(finalized.status, 403);
  assert.equal(harness.rows.get(attachmentId).state, "failed");
  assert.equal(harness.objects.size, 0);
});

test("promotion outages keep the upload pending for a later retry", async () => {
  const harness = makeHarness({ moveStatus: 503 });
  await prepareAndUpload(harness);
  const finalized = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(finalized.status, 502);
  assert.equal(harness.rows.get(attachmentId).state, "pending");
  assert.equal(harness.objects.has(`${STAGING_BUCKET}/${ownerA}/${attachmentId}.txt`), true);
});

test("concurrent or repeated finalize after promotion is idempotent", async () => {
  const harness = makeHarness();
  await prepareAndUpload(harness);
  const first = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(first.status, 200);
  harness.rows.get(attachmentId).state = "pending";
  const second = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(second.status, 200);
  assert.equal(harness.rows.get(attachmentId).state, "ready");
  assert.equal(harness.storageCalls.filter(call => call.pathname === "/storage/v1/object/move").length, 1);
});

test("uploads signed before staging existed are still finalized from the private bucket", async () => {
  const bytes = Buffer.from("safe text file");
  const harness = makeHarness({ bytes, autoUpload: false });
  await prepareAndUpload(harness, bytes);
  harness.objects.set(`${BUCKET}/${ownerA}/${attachmentId}.txt`, () => bytes);
  const finalized = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(finalized.status, 200);
  assert.equal(harness.rows.get(attachmentId).state, "ready");
  assert.equal(harness.storageCalls.some(call => call.pathname === "/storage/v1/object/move"), false);
});

test("finalize without uploaded bytes reports a missing upload", async () => {
  const harness = makeHarness({ autoUpload: false });
  await prepareAndUpload(harness);
  const finalized = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(finalized.status, 409);
  assert.equal(finalized.body.error.code, "upload_missing");
  assert.equal(harness.rows.get(attachmentId).state, "pending");
});

test("finalize by an account that already lost write access discards the staged upload server-side", async () => {
  const harness = makeHarness({ permissionsByCall: [writeAccess, readOnlyAccess] });
  await prepareAndUpload(harness);
  const finalized = await harness.handler(harness.request("POST", { action: "finalize", body: { id: attachmentId } }));
  assert.equal(finalized.status, 403);
  assert.equal(harness.rows.get(attachmentId).state, "failed");
  assert.ok(harness.rows.get(attachmentId).deleted_at);
  assert.equal(harness.objects.size, 0);
  assert.equal(harness.storageCalls.some(call => call.pathname === "/storage/v1/object/move"), false);
  const prepared = await harness.handler(harness.request("POST", { action: "prepare", body: preparedBody(Buffer.from("x")) }));
  assert.equal(prepared.status, 403);
});

test("accounts without write access can abort their own pending upload but cannot prepare", async () => {
  const harness = makeHarness({ permissionsByCall: [writeAccess, readOnlyAccess] });
  await prepareAndUpload(harness);
  const prepared = await harness.handler(harness.request("POST", { action: "prepare", body: preparedBody(Buffer.from("x")) }));
  assert.equal(prepared.status, 403);
  assert.equal(harness.rows.get(attachmentId).state, "pending");
  const aborted = await harness.handler(harness.request("POST", { action: "abort", body: { id: attachmentId } }));
  assert.equal(aborted.status, 200);
  assert.equal(harness.rows.get(attachmentId).state, "failed");
  assert.equal(harness.objects.size, 0);
  const foreign = await harness.handler(harness.request("POST", {
    action: "abort", body: { id: attachmentId }, token: "test-token-user-b"
  }));
  assert.equal(foreign.status, 404);
});

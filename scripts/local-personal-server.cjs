"use strict";

// Persistent personal-use server: serves build-output and the real API handlers against
// the private `mihwer-personal` stack only. It never creates, reads or deletes users and
// never loads a service/secret key.
const { createServer } = require("node:http");
const { readFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { extname, join, resolve, sep } = require("node:path");
const { isolatedSupabaseStatus } = require("./isolated-supabase-status.cjs");
const { createHandler } = require("../api/_lib/mihwar-data");
const { createAttachmentHandler } = require("../api/_lib/mihwar-attachments");
const { createAccessHandler } = require("../api/_lib/access");
const { IdentityError, MihwarAuthIdentityProvider } = require("../api/_lib/identity");

const PROJECT_ID = "mihwer-personal";
const API_URL = "http://127.0.0.1:54341";
const PORT = 4190;
const STATIC_ROOT = resolve(__dirname, "..", "build-output");
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

function assertPersonalConfig(config) {
  if (!/^project_id\s*=\s*"mihwer-personal"\s*$/m.test(config) ||
      !/^port\s*=\s*54341\s*$/m.test(config) ||
      /\[auth\.hook\.custom_access_token\]\s*\nenabled\s*=\s*true/.test(config) ||
      !/^signing_keys_path\s*=/m.test(config) ||
      !/^secret_key\s*=\s*"env\(/m.test(config)) {
    throw new Error("Refusing personal server: workdir is not the private mihwer-personal project with custom keys.");
  }
}

function json(response, status, value) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(JSON.stringify(value));
}

async function bodyJson(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 100_000) throw new IdentityError("validation_failed", 400);
    chunks.push(chunk);
  }
  if (bytes === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new IdentityError("validation_failed", 400);
  }
}

function serveStatic(request, response) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
  } catch {
    json(response, 400, { error: { code: "invalid_path" } });
    return;
  }
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const target = resolve(STATIC_ROOT, relative);
  if (target !== STATIC_ROOT && !target.startsWith(`${STATIC_ROOT}${sep}`)) {
    json(response, 404, { error: { code: "not_found" } });
    return;
  }
  let content;
  try {
    content = readFileSync(target);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR") {
      json(response, 404, { error: { code: "not_found" } });
      return;
    }
    throw error;
  }
  response.writeHead(200, {
    "content-type": MIME_TYPES[extname(target).toLowerCase()] || "application/octet-stream",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(content);
}

async function main() {
  const workdir = resolve(process.env.MIHWAR_PERSONAL_SUPABASE_WORKDIR || join(homedir(), "MihwarPersonal"));
  assertPersonalConfig(readFileSync(join(workdir, "supabase", "config.toml"), "utf8"));
  const local = isolatedSupabaseStatus(workdir);
  if (local.API_URL !== API_URL || !local.ANON_KEY) {
    throw new Error("personal_supabase_configuration_invalid");
  }
  const env = { MIHWAR_SUPABASE_URL: API_URL, MIHWAR_SUPABASE_ANON_KEY: local.ANON_KEY };
  const provider = new MihwarAuthIdentityProvider({ env });
  const dataHandler = await createHandler({ provider, env });
  const handlers = {
    access: await createAccessHandler({ provider, env }),
    attachments: createAttachmentHandler({ provider, env })
  };

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://127.0.0.1");
      if (url.pathname === "/api/v1/auth-config") {
        if (request.method !== "GET") {
          json(response, 405, { error: "Method not allowed." });
          return;
        }
        json(response, 200, {
          supabaseUrl: API_URL,
          supabaseAnonKey: local.ANON_KEY,
          emailAuthEnabled: true,
          phoneAuthEnabled: false
        });
        return;
      }
      if (url.pathname.startsWith("/api/v1/")) {
        const query = Object.fromEntries(url.searchParams.entries());
        query.resource = url.pathname.slice("/api/v1/".length);
        const handler = handlers[query.resource] || dataHandler;
        const result = await handler({
          method: request.method,
          headers: request.headers,
          query,
          body: await bodyJson(request)
        });
        response.writeHead(result.status, result.headers);
        response.end(JSON.stringify(result.body));
        return;
      }
      if (request.method !== "GET" && request.method !== "HEAD") {
        json(response, 405, { error: { code: "method_not_allowed" } });
        return;
      }
      serveStatic(request, response);
    } catch (error) {
      const status = error instanceof IdentityError ? error.status : 500;
      json(response, status, {
        error: { code: error instanceof IdentityError ? error.code : "personal_server_error" }
      });
    }
  });

  await new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(PORT, "127.0.0.1", resolvePromise);
  });
  process.stdout.write(`Mihwar personal server ready at http://127.0.0.1:${PORT}/ (project ${PROJECT_ID}).\n`);
  const stop = () => server.close(() => { process.exitCode = 0; });
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

if (require.main === module) {
  main().catch(error => {
    process.stderr.write(`${error.message || "personal_server_failed"}\n`);
    process.exitCode = 1;
  });
}

module.exports = { assertPersonalConfig };

"use strict";

module.exports = function handler(request, response) {
  response.setHeader("Cache-Control", "no-store, max-age=0");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }

  const supabaseUrl = String(process.env.MIHWAR_SUPABASE_URL || "").trim();
  const supabaseAnonKey = String(process.env.MIHWAR_SUPABASE_ANON_KEY || "").trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    return response.status(503).json({ error: "Mihwar authentication is not configured." });
  }

  let url;
  try {
    url = new URL(supabaseUrl);
  } catch {
    return response.status(503).json({ error: "Mihwar authentication is not configured." });
  }
  const hostedProject = url.protocol === "https:" &&
    /^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname);
  const localProject = url.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname) &&
    Boolean(url.port);
  if ((!hostedProject && !localProject) || url.pathname !== "/" || url.search || url.hash) {
    return response.status(503).json({ error: "Mihwar authentication is not configured." });
  }

  return response.status(200).json({
    supabaseUrl: url.origin,
    supabaseAnonKey,
    emailAuthEnabled: process.env.MIHWAR_AUTH_EMAIL_ENABLED === "true" ||
      (localProject && process.env.MIHWAR_AUTH_EMAIL_ENABLED !== "false"),
    phoneAuthEnabled: process.env.MIHWAR_AUTH_PHONE_ENABLED === "true",
    sarhAccountOrigin: process.env.MIHWAR_SARH_MODE === "linked" ? process.env.MIHWAR_SARH_ACCOUNT_ORIGIN || null : null
  });
};

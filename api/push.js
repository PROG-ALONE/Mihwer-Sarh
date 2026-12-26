"use strict";
/* إرسال إشعار واحد: يشفّر الرسالة (RFC 8291) ويوقّعها (VAPID) ثم يسلّمها لخدمة المتصفح.
   بلا حالة ولا أسرار: مفتاح التوقيع يأتي مع الطلب من قاعدة نيسب، ولا يُسجَّل شيء هنا. */
const c = require("node:crypto");
const HOST = /^([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|mozilla\.com|windows\.com)$/;
const b64 = b => Buffer.from(b).toString("base64url"), un = s => Buffer.from(String(s), "base64url");
const hkdf = (salt, key, info, n) => Buffer.from(c.hkdfSync("sha256", key, salt, info, n));
function encrypt(text, p256dh, auth, pair = c.createECDH("prime256v1"), salt = c.randomBytes(16)) {
  const mine = pair.generateKeys(), theirs = un(p256dh), secret = pair.computeSecret(theirs);
  const ikm = hkdf(un(auth), secret, Buffer.concat([Buffer.from("WebPush: info\0"), theirs, mine]), 32);
  const key = hkdf(salt, ikm, "Content-Encoding: aes128gcm\0", 16), nonce = hkdf(salt, ikm, "Content-Encoding: nonce\0", 12);
  const g = c.createCipheriv("aes-128-gcm", key, nonce), body = Buffer.concat([g.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), g.final(), g.getAuthTag()]);
  const size = Buffer.alloc(4); size.writeUInt32BE(4096); return Buffer.concat([salt, size, Buffer.from([mine.length]), mine, body]);
}
function vapid(aud, pub, priv, now = Date.now()) {
  const P = un(pub), key = c.createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: b64(P.subarray(1, 33)), y: b64(P.subarray(33)), d: priv } });
  const head = `${b64('{"typ":"JWT","alg":"ES256"}')}.${b64(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 43200, sub: "https://mihwer-sarh.vercel.app" }))}`;
  return `vapid t=${head}.${b64(c.sign("sha256", Buffer.from(head), { key, dsaEncoding: "ieee-p1363" }))}, k=${pub}`;
}
function keys() { const e = c.createECDH("prime256v1"); e.generateKeys(); return { pub: b64(e.getPublicKey()), priv: b64(Buffer.concat([Buffer.alloc(32 - e.getPrivateKey().length), e.getPrivateKey()])) }; }
module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store"); if (req.method !== "POST") return res.status(405).end();
  const b = req.body || {}; if (b.make === "keys") return res.status(200).json(keys());
  let u; try { u = new URL(b.sub.endpoint); } catch { return res.status(400).end(); }
  if (u.protocol !== "https:" || u.port || u.username || !HOST.test(u.hostname) || !b.pub || !b.priv || JSON.stringify(b.msg || "").length > 2500) return res.status(400).end();
  try {
    const r = await fetch(u, { method: "POST", redirect: "error", signal: AbortSignal.timeout(6000), headers: { authorization: vapid(u.origin, b.pub, b.priv), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "1800", urgency: "high" }, body: encrypt(JSON.stringify(b.msg), b.sub.p256dh, b.sub.auth) });
    if (r.status === 404 || r.status === 410) return res.status(410).send(u.href); return res.status(r.ok ? 200 : 502).send(String(r.status));
  } catch { return res.status(502).end(); }
};
Object.assign(module.exports, { encrypt, vapid, keys });

// Notifications « Web Push » de l'appli PokéAlex (gratuites, sans service tiers à installer) :
// le serveur de notifications d'Apple / Google / Mozilla les remet à l'appareil, comme celles d'une appli de l'App Store.
// Normes : RFC 8291 (chiffrement aes128gcm) et RFC 8292 (identification VAPID).
// Écrit uniquement avec WebCrypto : marche à l'identique dans Node 22 (GitHub Actions) et dans un navigateur (tests).

const enc = new TextEncoder();
const S = () => globalThis.crypto.subtle;
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
export const b64u = (b) => { let s = ""; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
export const ub64 = (s) => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };

async function hkdf(ikm, salt, info, len) {
  const k = await S().importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await S().deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}

// Clé VAPID : JWK privée {kty:"EC",crv:"P-256",d,x,y} (secret GitHub VAPID_PRIVATE). La clé publique (65 octets) va dans l'appli.
export const vapidPublic = (jwk) => b64u(cat(new Uint8Array([4]), ub64(jwk.x), ub64(jwk.y)));

export async function vapidHeader(endpoint, jwk, subject, now = Date.now()) {
  const key = await S().importKey("jwk", { kty: "EC", crv: "P-256", d: jwk.d, x: jwk.x, y: jwk.y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const sig = await S().sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${vapidPublic(jwk)}`;
}

// Chiffre le message pour un appareil (abonnement {endpoint, keys:{p256dh, auth}}). « test » : sel et clé fixes (vecteurs de la RFC 8291).
export async function encrypt(payload, sub, test) {
  const ua = ub64(sub.keys.p256dh), auth = ub64(sub.keys.auth);
  const uaKey = await S().importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const as = test?.asJwk
    ? { privateKey: await S().importKey("jwk", test.asJwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]), pub: cat(new Uint8Array([4]), ub64(test.asJwk.x), ub64(test.asJwk.y)) }
    : await (async () => { const k = await S().generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]); return { privateKey: k.privateKey, pub: new Uint8Array(await S().exportKey("raw", k.publicKey)) }; })();
  const secret = new Uint8Array(await S().deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(secret, auth, cat(enc.encode("WebPush: info\0"), ua, as.pub), 32);
  const salt = test?.salt ? ub64(test.salt) : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(ikm, salt, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(ikm, salt, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await S().importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const data = typeof payload === "string" ? enc.encode(payload) : payload;
  const ct = new Uint8Array(await S().encrypt({ name: "AES-GCM", iv: nonce }, key, cat(data, new Uint8Array([2]))));
  const rs = test?.rs ?? 4096;
  return cat(salt, new Uint8Array([rs >>> 24, (rs >>> 16) & 255, (rs >>> 8) & 255, rs & 255, as.pub.length]), as.pub, ct);
}

// Envoie une notification à un appareil. Renvoie le code HTTP (201 = remise ; 404 / 410 = abonnement expiré, à oublier).
export async function sendPush(sub, msg, jwk, { subject = "https://velkair.github.io/PokeAlex/", ttl = 86400, urgency = "normal" } = {}) {
  const body = await encrypt(JSON.stringify(msg), sub);
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: { Authorization: await vapidHeader(sub.endpoint, jwk, subject), TTL: String(ttl), Urgency: urgency, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" },
    body,
  });
  return r.status;
}

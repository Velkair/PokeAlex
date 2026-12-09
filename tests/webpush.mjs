// Contrôle du chiffrement des notifications avec l'exemple officiel de la RFC 8291 (annexe A) et de la signature VAPID
import { encrypt, vapidHeader, b64u, ub64 } from "../scripts/lib/webpush.mjs";
const asPub = ub64("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
const asJwk = { kty: "EC", crv: "P-256", d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", x: b64u(asPub.slice(1, 33)), y: b64u(asPub.slice(33, 65)) };
const sub = { endpoint: "https://push.example.net/x", keys: { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" } };
const out = b64u(await encrypt("When I grow up, I want to be a watermelon", sub, { asJwk, salt: "DGv6ra1nlYgDCS1FRnbzlw", rs: 4096 }));
const exp = "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN";
const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const h = await vapidHeader("https://web.push.apple.com/x", await crypto.subtle.exportKey("jwk", k.privateKey), "https://velkair.github.io/PokeAlex/");
const t = h.match(/t=([^,]+)/)[1].split(".");
const pk = await crypto.subtle.importKey("raw", ub64(h.match(/k=(.+)$/)[1]), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
const sig = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pk, ub64(t[2]), new TextEncoder().encode(t[0] + "." + t[1]));
console.log((out === exp ? "OK" : "KO") + " chiffrement RFC 8291\n" + (sig ? "OK" : "KO") + " signature VAPID");
if (out !== exp || !sig) process.exit(1);

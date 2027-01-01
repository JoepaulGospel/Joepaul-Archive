import { createHmac, createHash, timingSafeEqual } from "node:crypto";
const sign = (env, v) => createHmac("sha256", env.SESSION_SECRET).update(v).digest("hex");
const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export const checkPassword = (env, p) => Boolean(env.ADMIN_PASSWORD) && same(p, env.ADMIN_PASSWORD);
export function sessionCookie(env) {
  const exp = String(Date.now() + 30 * 864e5);
  return `s=${exp}.${sign(env, exp + env.ADMIN_PASSWORD)}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`;
}
export function isAdmin(env, req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|; )s=(\d+)\.([a-f0-9]+)/);
  return Boolean(m && env.SESSION_SECRET && Number(m[1]) > Date.now() && same(m[2], sign(env, m[1] + env.ADMIN_PASSWORD)));
}
export function uploadSignature(env) {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "notes";
  const signature = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`).digest("hex");
  return { timestamp, folder, signature, apiKey: env.CLOUDINARY_API_KEY, cloud: env.CLOUDINARY_CLOUD_NAME };
}

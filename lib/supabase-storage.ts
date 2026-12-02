import { HttpError } from "./private-api";

export async function storageRequest(endpoint: string, init: RequestInit = {}) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!process.env.SUPABASE_URL || !key)
    throw new HttpError(503, "私有文件存储尚未配置。");
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  // Legacy service role keys are JWTs. New sb_secret keys use the apikey header.
  if (!key.startsWith("sb_secret_"))
    headers.set("Authorization", "Bearer " + key);
  return fetch(new URL("/storage/v1/" + endpoint, process.env.SUPABASE_URL), {
    ...init,
    headers,
    cache: "no-store",
  });
}

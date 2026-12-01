import { cookies, headers } from "next/headers";

export type Member = "a" | "b";
export const sessionCookie = "our_page_session";
export const refreshCookie = "our_page_refresh";
export const demoCookie = "our_page_preview_member";

function memberForId(id: unknown): Member | null {
  if (!id || typeof id !== "string") return null;
  if (id === process.env.OUR_PAGE_MEMBER_A_ID) return "a";
  if (id === process.env.OUR_PAGE_MEMBER_B_ID) return "b";
  return null;
}

export function cloudReady() {
  const a = process.env.OUR_PAGE_MEMBER_A_ID;
  const b = process.env.OUR_PAGE_MEMBER_B_ID;
  return Boolean(
    process.env.SUPABASE_URL?.startsWith("https://") &&
    process.env.SUPABASE_PUBLISHABLE_KEY &&
    process.env.SUPABASE_SECRET_KEY &&
    a &&
    b &&
    a !== b,
  );
}

export async function localPreview() {
  const h = await headers();
  const host = h.get("host") ?? "";
  const loopback = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
  const forwarded = h.get("x-forwarded-for");
  const forwardedHost = h.get("x-forwarded-host");
  return (
    !process.env.VERCEL &&
    !process.env.SUPABASE_URL &&
    (process.env.NODE_ENV === "development" ||
      process.env.OUR_ATLAS_LOCAL === "1") &&
    loopback.test(host) &&
    (!forwardedHost || loopback.test(forwardedHost)) &&
    (!forwarded ||
      forwarded
        .split(",")
        .every((ip) =>
          ["::1", "127.0.0.1", "::ffff:127.0.0.1"].includes(ip.trim()),
        ))
  );
}

export async function memberSession(): Promise<Member | null> {
  const jar = await cookies();
  if (await localPreview())
    return jar.get(demoCookie)?.value === "b" ? "b" : "a";
  const token = jar.get(sessionCookie)?.value;
  if (!cloudReady() || !token) return null;
  const result = await fetch(
    new URL("/auth/v1/user", process.env.SUPABASE_URL),
    {
      headers: {
        apikey: process.env.SUPABASE_PUBLISHABLE_KEY!,
        Authorization: "Bearer " + token,
      },
      cache: "no-store",
    },
  );
  if (!result.ok) return null;
  return memberForId((await result.json()).id);
}

export async function localAccess(): Promise<boolean> {
  return Boolean(await memberSession());
}

export function tokenExpiry(token: string | undefined): number {
  // Only used to schedule renewal. Authorization always goes through /auth/v1/user.
  try {
    const exp = JSON.parse(
      Buffer.from(token!.split(".")[1], "base64url").toString("utf8"),
    ).exp;
    return typeof exp === "number" && Number.isFinite(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export async function exchangeSession(
  grant: "password" | "refresh_token",
  credentials: Record<string, string>,
) {
  if (!cloudReady()) return null;
  const response = await fetch(
    new URL("/auth/v1/token?grant_type=" + grant, process.env.SUPABASE_URL),
    {
      method: "POST",
      headers: {
        apikey: process.env.SUPABASE_PUBLISHABLE_KEY!,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(credentials),
      cache: "no-store",
    },
  );
  if (response.status >= 500 || response.status === 429)
    throw Error("Auth unavailable");
  if (!response.ok) return null;
  const result = await response.json();
  const member = memberForId(result.user?.id);
  return member &&
    typeof result.access_token === "string" &&
    typeof result.refresh_token === "string"
    ? {
        member,
        token: result.access_token as string,
        refresh: result.refresh_token as string,
        maxAge: Number(result.expires_in) || 3600,
      }
    : null;
}

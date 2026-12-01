import { cookies } from "next/headers";
import {
  cloudReady,
  demoCookie,
  localPreview,
  memberSession,
  exchangeSession,
  refreshCookie,
  sessionCookie,
  tokenExpiry,
} from "../../../lib/local";
import {
  handle,
  HttpError,
  json,
  readJson,
  requireSameOrigin,
} from "../../../lib/private-api";

export const dynamic = "force-dynamic";

export const GET = () =>
  handle(async () => {
    const jar = await cookies();
    const [member, local] = await Promise.all([
      memberSession(),
      localPreview(),
    ]);
    return json({
      member,
      local,
      configured: cloudReady(),
      canRenew: cloudReady() && jar.has(refreshCookie),
      expiresAt: tokenExpiry(jar.get(sessionCookie)?.value),
    });
  });

export const POST = (req: Request) =>
  handle(async () => {
    const data = await readJson(req, 4096);
    const jar = await cookies();
    if (await localPreview()) {
      if (data.member !== "a" && data.member !== "b")
        throw new HttpError(400, "请选择预览身份。");
      jar.set(demoCookie, data.member, {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
      });
      return json({ member: data.member });
    }
    if (!cloudReady()) throw new HttpError(503, "站点尚未配置双人登录。");
    const refresh = jar.get(refreshCookie)?.value;
    const renew = data.refresh === true;
    if (renew && !refresh) throw new HttpError(401, "请重新登录。");
    if (
      !renew &&
      (typeof data.email !== "string" || typeof data.password !== "string")
    )
      throw new HttpError(400, "请输入邮箱和密码。");
    const session = renew
      ? await exchangeSession("refresh_token", { refresh_token: refresh! })
      : await exchangeSession("password", {
          email: data.email,
          password: data.password,
        });
    if (!session) {
      if (renew)
        jar.set(refreshCookie, "", {
          path: "/api/session",
          maxAge: 0,
          httpOnly: true,
          secure: true,
          sameSite: "strict",
        });
      throw new HttpError(
        401,
        renew ? "请重新登录。" : "账号或密码有误，或此账号未受邀请。",
      );
    }
    const options = {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
    } as const;
    jar.set(sessionCookie, session.token, {
      ...options,
      path: "/",
      maxAge: session.maxAge,
    });
    jar.set(refreshCookie, session.refresh, {
      ...options,
      path: "/api/session",
      maxAge: 30 * 86400,
    });
    return json({
      member: session.member,
      expiresAt: Date.now() + session.maxAge * 1000,
    });
  });

export const DELETE = (req: Request) =>
  handle(async () => {
    requireSameOrigin(req);
    const jar = await cookies();
    const token = jar.get(sessionCookie)?.value;
    const refresh = jar.get(refreshCookie)?.value;
    if (cloudReady() && (token || refresh)) {
      const revoke = (access: string) =>
        fetch(
          new URL("/auth/v1/logout?scope=local", process.env.SUPABASE_URL),
          {
            method: "POST",
            headers: {
              apikey: process.env.SUPABASE_PUBLISHABLE_KEY!,
              Authorization: "Bearer " + access,
            },
            cache: "no-store",
          },
        );
      try {
        const result = token ? await revoke(token) : null;
        if (
          (!result || result.status === 401 || result.status === 403) &&
          refresh
        ) {
          const restored = await exchangeSession("refresh_token", {
            refresh_token: refresh,
          });
          if (restored) await revoke(restored.token);
        }
      } catch {
        /* Always clear this browser's credentials when it signs out. */
      }
    }
    jar.set(refreshCookie, "", {
      path: "/api/session",
      maxAge: 0,
      httpOnly: true,
      secure: true,
      sameSite: "strict",
    });
    jar.delete(sessionCookie);
    jar.delete(demoCookie);
    return json({ ok: true });
  });

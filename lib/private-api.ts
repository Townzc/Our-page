import { memberSession, type Member } from "./local";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

export async function requireMember(): Promise<Member> {
  const member = await memberSession();
  if (!member) throw new HttpError(401, "请先登录。");
  return member;
}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && new URL(origin).host !== request.headers.get("host"))
  ) {
    throw new HttpError(403, "请从网站内进行此操作。");
  }
}

export async function readJson(request: Request, maxBytes = 1024 * 1024) {
  requireSameOrigin(request);
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") || "",
    )
  ) {
    throw new HttpError(415, "请求需要使用 JSON 格式。");
  }
  if (Number(request.headers.get("content-length")) > maxBytes)
    throw new HttpError(413, "内容太大。");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "缺少请求内容。");
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    length += chunk.value.length;
    if (length > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, "内容太大。");
    }
    chunks.push(chunk.value);
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (result === null || typeof result !== "object" || Array.isArray(result))
      throw Error();
    return result;
  } catch {
    throw new HttpError(400, "请求内容无法读取。");
  }
}

export async function handle(
  action: () => Promise<Response>,
): Promise<Response> {
  try {
    return await action();
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    return json({ error: "数据服务暂时不可用，请稍后再试。" }, 503);
  }
}

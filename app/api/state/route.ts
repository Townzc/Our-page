import {
  handle,
  HttpError,
  json,
  readJson,
  requireMember,
} from "../../../lib/private-api";
import { getState, saveState } from "../../../lib/store";

export const dynamic = "force-dynamic";
function validKey(key: unknown): string {
  if (typeof key !== "string" || !/^[a-zA-Z0-9_.:-]{1,96}$/.test(key))
    throw new HttpError(400, "数据名称无效。");
  return key;
}

export const GET = (req: Request) =>
  handle(async () => {
    await requireMember();
    return json(
      await getState(validKey(new URL(req.url).searchParams.get("key"))),
    );
  });

export const POST = (req: Request) =>
  handle(async () => {
    await requireMember();
    const data = await readJson(req);
    const key = validKey(data.key);
    if (
      !Object.hasOwn(data, "value") ||
      !Number.isSafeInteger(data.revision) ||
      data.revision < 0
    ) {
      throw new HttpError(400, "保存的内容或版本无效。");
    }
    if (!(await saveState(key, data.value, data.revision))) {
      return json(
        { ...(await getState(key)), error: "对方刚更新了内容，请查看新版本。" },
        409,
      );
    }
    return json({ value: data.value, revision: data.revision + 1 });
  });

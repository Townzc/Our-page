import {
  handle,
  HttpError,
  json,
  requireMember,
} from "../../../../lib/private-api";
import { openLetter } from "../../../../lib/store";
export const dynamic = "force-dynamic";
export const GET = (_: Request, context: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const member = await requireMember();
    const { id } = await context.params;
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
      throw new HttpError(404, "信件不存在。");
    return json(await openLetter(member, id));
  });

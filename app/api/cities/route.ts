import { searchCities } from "@/lib/city-search";
import { handle, json, requireMember } from "@/lib/private-api";

export const dynamic = "force-dynamic";

export const GET = (request: Request) =>
  handle(async () => {
    await requireMember();
    const query = new URL(request.url).searchParams.get("q") || "";
    return json(query.length > 120 ? { cities: [] } : await searchCities(query));
  });

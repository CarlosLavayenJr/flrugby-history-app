import { listFloridaTeams } from "@/lib/teams";

export async function GET() {
  return Response.json(await listFloridaTeams(), {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}

import type { NextRequest } from "next/server";
import { adminAuthConfigured, handlers } from "@/lib/admin-auth";

export function GET(request: NextRequest) {
  return adminAuthConfigured() ? handlers.GET(request) : new Response(null, { status: 404 });
}

export function POST(request: NextRequest) {
  return adminAuthConfigured() ? handlers.POST(request) : new Response(null, { status: 404 });
}

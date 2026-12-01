import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const POST = async () => NextResponse.json({ code: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });

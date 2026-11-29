import { NextRequest } from "next/server";
import { proxyVoiceSession } from "../../../../lib/ai/proxy";

export const runtime = "nodejs";

export function POST(request: NextRequest) {
  return proxyVoiceSession(request);
}

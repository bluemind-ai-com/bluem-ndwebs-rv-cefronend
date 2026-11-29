import { NextRequest } from "next/server";
import { proxyImageUpload } from "../../../../lib/ai/proxy";

export const runtime = "nodejs";

export function POST(request: NextRequest) {
  return proxyImageUpload(request);
}

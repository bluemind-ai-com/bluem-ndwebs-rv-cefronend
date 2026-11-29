import { NextRequest } from "next/server";
import { proxyImageFile } from "../../../../../lib/ai/proxy";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ imageId: string }> }) {
  const { imageId } = await context.params;
  return proxyImageFile(request, imageId);
}

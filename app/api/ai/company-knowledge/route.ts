import { buildCompanyKnowledge } from "../../../lib/ai/company-knowledge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public company information only. No chat, customer, order or credential data.
export async function GET() {
  return Response.json(await buildCompanyKnowledge(), {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

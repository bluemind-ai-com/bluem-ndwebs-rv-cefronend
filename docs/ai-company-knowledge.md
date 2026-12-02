# BlueMind Web Service assistant knowledge

Scope: planning, explanation, comparison and recommendations only. No UI, order,
payment, invoice, customer database or employee workflow changes.

## Sources

- `app/quote/quote-data.ts`: every public package name, description, feature,
  limit, exclusion, estimated duration, handover condition and general term.
- `app/care/care-data.ts` and `care-faq-data.json`: Care scope and published FAQs.
- The existing public `/api/pricing/packages` and `/api/care/plans` services:
  current monetary amounts and offer validity, read-only on every knowledge request.
- `/services` and `/about-bluemind-ai`: reviewed for the team/assistant boundary.
- Owner's current instructions: no actions; answer in English, Arabic or Swedish;
  recommend by fit; uncertain facts require team confirmation.

`GET /api/ai/company-knowledge` combines only public facts. It contains no customer
records, chat history or secrets. No credentials are sent to pricing services.
It is not a new order or payment integration. A missing, ambiguous or invalid
price is null and requires confirmation, never an old fallback price.

The active chat provider is the separate `bluemind-ai-new` service, not Vercel.
Its narrowly scoped company-knowledge consumer fetches this fixed public URL for
requests whose existing `metadata.client` is `bluemindwebservice.com`. It inserts
fresh facts into the model's system context without storing them as a customer
message. Other BlueMind applications retain their existing personas. Failed or
expired knowledge fetches use a conservative no-price, no-action fallback.
Both the Vercel knowledge endpoint and the provider consumer must be deployed;
deploying this frontend repository alone does not change model answers.

## Conflicts found on 3 December 2026

1. The pricing API still includes older customer account/sign-in descriptions.
   Current expanded `/quote` details and owner instructions instead describe guest
   booking/purchases, email verification and secure follow-up links. Import only
   price/offer fields from that API; public quote-data is the scope authority.
   Additional account features require team confirmation.
2. The legacy `carePolicy` export says cancellation is unconfirmed. The actual
   published Care FAQ matches the owner's cancellation rules and is authoritative.
   This task does not change cancellation execution or legal documents.
3. `/services` says a site can be ready in as little as five days, depending on
   the project. This is not a guarantee: use each package's estimated range and
   start conditions in quoteNotes.

The advertised launch offer ends after 28 February 2027, Europe/Stockholm
(`2027-03-01T00:00:00+01:00`, exclusive). Check actual server time, current price
and the upstream offer window for every response. Reject stale active flags.

## Checks

- `npm run typecheck` and `npm run build`
- `node node_modules/@playwright/test/cli.js test --config playwright.ai-knowledge.config.ts`
- Provider: `node --test scripts/company-knowledge.test.js` and `npm run check`
- Real-response evaluations in all three languages, followed by public-site
  browser tests. Mocked tests alone do not prove the model received the knowledge.

No production customer data or credentials belong in this repository or reports.

Provider baseline caveat: `npm run check` passes syntax, image-chat and reminder
checks, but its existing voice verifier still expects the removed
`transcriptionSessions.create` call. The current voice implementation already uses
`/v1/realtime/client_secrets` in commit d37a116. This unrelated stale assertion is
not changed or represented as a passing test in this knowledge-only release.

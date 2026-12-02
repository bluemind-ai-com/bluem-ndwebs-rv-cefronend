# BlueMind AI Learn More: Release Readiness

Internal engineering notes, not customer-facing copy. Reviewed 2026-12-02.

## Scope and evidence

The requested page includes operational guarantees, not just translated marketing
copy. The localized page uses current-capability wording instead of promising
unverified behavior. The owner requested publication of the prepared website
content on 2026-12-02; this release publishes only that current-capability copy.
The requested backend changes have NOT been implemented by this page change.

Frontend inspected in this repository. Backend sources inspected read-only at
`Desktop/BlueMind-AI-New/backend` and `Desktop/BlueMind Web Service/backend`.
Those local backend copies have not been verified against deployed revisions.
No production conversations, customer records, payment credentials, or logs were
retrieved. No database or provider settings were changed.

## Blocking requirements

| Requirement | Evidence / gap | Required before claiming readiness |
| --- | --- | --- |
| No permanent chat history | `app/lib/ai/proxy.ts` forwards chat to a separate AI service and exposes conversation retrieval. `app/ask-ai/chat-workspace.tsx` reloads conversations. The inspected AI backend's `modules/memory/conversation.model.js` stores messages and summaries without an expiry index. `memory.repository.js` saves conversations; its delete function is a soft delete. | Confirm deployed backend/repository ownership and introduce a website-specific ephemeral conversation lifecycle, including attachments, extracted memory, summaries, logs, backups and cleanup tests. Do not silently erase existing history or alter other clients of the shared AI service. |
| Provider retention | AI backend uses OpenAI Responses. Organization/project retention settings and data-sharing settings have not been inspected. Setting `store: false` alone does not establish zero retention across provider logs and features. | Account owner must verify applicable project settings and approval, endpoint eligibility and any voice/image retention. Record evidence without secrets. |
| Confirm summary before sending | Public chat proxies messages and attachments; no verified chat-to-order approval contract was found. | Implement server-owned draft/version, explicit confirmation bound to the reviewed summary, validation, authorization and idempotent submission. Tests must prove edits invalidate prior confirmation and retries cannot duplicate an order. |
| Employee data access | Separate order backend has admin/employee roles and authenticated routes. Field-level visibility for the required responsibilities is not verified. | Test actual role and project-assignment matrix at API level, including field minimization, denied cross-project access and negative authorization cases. |
| Payment availability | `app/quote/purchase-flow.tsx` explicitly uses sandbox checkout. Klarna and PayPal are flag-dependent. Swish/invoice issuance through chat was not found. | Verify enabled production methods from trusted server configuration and confirm end-to-end provider redirects/webhooks before advertising them. Do not enable live payments as a side effect of this copy change. |
| Card data | Existing quote flow redirects to hosted checkout. That does not prove arbitrary chat text or attachments cannot contain card details. | Enforce sensitive-payment-data handling across chat ingress, uploads and logs, with negative tests. Never store CVV; only scoped provider references for subscriptions. Do not test with real card data. |
| Care subscriptions | `app/care/care-data.ts` lists Essential, Plus and Pro, but policies require confirmation. Chat knowledge synchronization and live activation are not verified. | Use the same verified catalog for assistant recommendations, checkout and fulfillment. Do not imply activation is available simply because a plan is listed. |
| Deletion requests | No verified deletion-request workflow from public chat. Inspected conversation deletion is soft deletion, not proof of data erasure. | Authenticated request intake, correct scope, ownership checks, execution across applicable stores/providers and accurate completion status. Test failures and partial completion; never label a request complete on intake. |

## Current page behavior

- Planning guidance and user choice are explained without automatic-order claims.
- Chat-to-team submission, assistant payments and invoice issuance are stated as
  unavailable, rather than silently presenting future functionality as live.
- Conversation history is distinguished from submitted order details. There is
  no no-retention guarantee, automatic erasure promise or invented retention time.
- Payment details must not be sent in chat. Information/deletion requests go to
  the existing contact email, not an unimplemented assistant action.
- Care links to the existing catalog without adding prices, entitlements or
  subscription activation promises.
- No order-follow-up section, internal employee details, database explanations,
  or storage costs are displayed.

## Provider documentation

Official OpenAI data controls:
https://developers.openai.com/api/docs/guides/your-data

Documentation describes possible controls; it is not evidence that this project's
account has them enabled. Do not substitute documentation for account verification.

## Publication gate

Do not replace the current-capability copy with the requested future-state promises
until the above acceptance checks pass against the actual deployed services.
Do not present this frontend build or its browser tests as backend verification.

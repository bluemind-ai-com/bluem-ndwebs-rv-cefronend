# Security release readiness

## Scope and evidence

This release updates `/security` in English, Arabic and Swedish. It does NOT
activate file storage, MFA, backups, deletion jobs or staff offboarding.
The public copy deliberately does not promise those capabilities or a 30-day SLA.

Reviewed the frontend customer proxy and the separate local order/workspace
backend at revision `95e8335ffb144d0df0795adf3d84646adba51981`. That local
revision has not been matched to the deployed service. No customer data,
production database, provider secrets or production logs were accessed.

The existing local `node --test test/admin.test.js` suite passed 8 tests with
synthetic credentials and no database URL. It covers distinct employee identities,
denial of admin order access to employees and unauthenticated callers, and basic
session behavior. This is NOT a cross-project isolation, restore or offboarding test.

## Release gates before stronger customer claims

| Area | Observed / remaining work | Acceptance evidence needed |
| --- | --- | --- |
| Private project files | Employee-assignment filters exist in the local backend. Storage privacy, download authorization and expiring links remain unconfirmed. | Test projects A/B and assigned/unassigned accounts; denied direct-object access; expired and revoked links; object storage public access disabled. |
| Secrets | Frontend ignores local environment files. This is not a dedicated team secret vault or a guarantee about Git history. | Choose secret manager, account/role access, rotation and delivery procedure. Keep credentials out of messages, logs, artifacts and source. |
| Staff identity and MFA | Local code distinguishes staff but does not establish independent admin email accounts with enforced MFA. | Approved identity provider or authentication migration, enrollment and recovery plan; test denied access without second factor, including direct API calls. |
| Least privilege | Local employee routes filter assignments and deny admin order routes. Project field-level disclosure and deployed behavior still need verification. | Order manager, developer, unrelated staff and revoked staff tests against isolated staging data. Verify invoices/contact details are omitted where unnecessary. |
| Revocation and audit | A complete server-side revocation and security audit lifecycle is not established by this release. | Existing sessions and file links fail after removal; audit sign-in/permission/delete events with actor, target, time and outcome, without secrets or full chats. |
| Backup service | No production schedule, separate destination, cost, encryption or retention evidence was available. | Provider/account approval and cost; daily files + database and pre-change snapshots; isolated encrypted destination; explicit expiry; failure notification tested. |
| Restore | No actual restore was performed. A local fixture copy would not verify the production backup service. | Restore synthetic project into an isolated environment, verify files/checksums and DB records, record elapsed time and periodic test owner/schedule. |
| Handover and deletion | No identity-confirmed handover, operational deletion or backup expiry workflow was activated. | Ownership inventory for hosting/domain/payment/services; authenticated request; acknowledged delivery; revoke/rotate; working copy deletion only after both handover and request confirmation; last backup expiry and honest completion notice. |
| Required records | No legal retention period was selected or advertised. | Determine applicable jurisdiction and record categories with the business's qualified adviser; keep required records separate from project files. |

## Decisions required

- Confirm the deployed backend repository/revision and Render workspace before
  changing staff authentication or data access. A workspace confirmation was requested.
- Identify the existing private storage, secret manager and backup services, or
  approve a provider and cost before provisioning. No new paid service was enabled.
- Approve account migration/MFA recovery, operational owners and alert recipients.
- Confirm the proposed 30-day backup retention and working-copy deletion policy
  only after provider support, costs, restore results and applicable retention needs
  have been checked. Do not promise these deadlines merely by changing page text.

## Non-destructive staging checks still required

Create only synthetic projects and individual test accounts in isolated staging.
Verify cross-project denial at API AND object-download level. Remove an assignment
and invalidate existing sessions/links. Simulate backup failure and confirm an alert;
restore files and database from the separate backup destination. Cancel a test
subscription and verify that no running files are deleted. Complete identity check,
handover acknowledgment and deletion request; verify revocation, working-copy
deletion, backup expiry and the final notice. These checks are pending, not passed.

Never connect this test flow to customer projects or use production credentials in
fixtures. Only reviewed source, translated public copy and non-sensitive test code
belong in the website commit.

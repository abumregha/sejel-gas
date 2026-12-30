# Documentation index

Current as of **2026-11-27** (shipment rebuild + stabilization complete, security gate deferred).

## Current / authoritative

| Doc | Use it for |
|---|---|
| `CURRENT_SYSTEM_DOCUMENTATION.md` | As-built architecture, DocTypes, data flows, screens, roles, permissions, known issues. Contains a Phase 4 + stabilization banner; historical sections are marked. |
| `SHIPMENT_REBUILD_STATUS.md` | The shipment rebuild spec, owner decisions, phase status, acceptance tests, evidence artifacts. |
| `DEPLOYMENT.md` | One bench / shared code, two sites, promotion checklist, rollback, mandatory restart after code changes. |
| `DEPOSIT_BALANCE_RECORD.md` | Deposit-balance indicator + record, nginx requirement, a11y/readability pass (2026-12-29). |
| `GUIDED_TOUR_AND_DECK.md` | In-app guided tour + the standalone HTML5 Arabic presentation (2026-12-30). |
| `BULK_SHIPMENT_ENTRY.md` | Multiple shipments on the same day in one pass; bulk API + form (2026-12-30). |

## Historical / evidence (read with the banner in mind)

| Doc | Status |
|---|---|
| `BUSINESS_INVARIANTS.md` | 2026-08-27, pre-Frappe paths; superseded by current system doc. |
| `INTERFACE_MINIMIZATION.md` | 2026-11-18 screen triage; superseded by current system doc §5. |
| `SIMPLE_MODE_REPORT.md` | 2026-11-17 Simple Mode build report; superseded. |
| `UX_REVIEW.md`, `UX_UI_STUDY.md` | UX studies; reopen-role lines corrected, otherwise historical. |
| `PILOT_HANDOFF_AR.md` | Role table corrected (`emp@sejel.ly` = Sejel Supervisor, unbound on production). |
| `SHIPMENT_INVOICE_AND_DEPOSITS_PLAN.md` | Marked complete after the 2026-11-27 rebuild/promotion. |
| `QA_ROUND_3_REPORT.md`, `QA_ROUND_4_REPORT.md`, `superpowers/` | Point-in-time QA and planning artifacts, kept as evidence. |

## Open (deliberately untouched)

Security gate: plaintext public ports, no HTTPS, password policy/2FA, unbound live supervisor,
offsite backup. See `CURRENT_SYSTEM_DOCUMENTATION.md` §7 and `SHIPMENT_REBUILD_STATUS.md` open items.

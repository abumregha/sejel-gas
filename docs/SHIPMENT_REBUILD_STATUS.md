# Shipment Module Rebuild — Spec Status

**Status:** all four phases completed on **`sejel_uat` only** (2026-11-27). Production `sejel.local` was never migrated, written to, or reconfigured.
**Companion:** `docs/CURRENT_SYSTEM_DOCUMENTATION.md` (as-built, Phase 4 banner).

## Scope and hard rules observed

| Rule | How it was honoured |
|---|---|
| UAT only | Every bench command used `--site sejel_uat`; only `/etc/nginx/sites-enabled/sejel-test` was edited. Production nginx `:8004` and site `sejel.local` untouched. |
| No out-of-scope fixes | Out-of-scope defects are listed below, not fixed. |
| Old DocTypes beside new until last phase | Phases 1–3 added `Shipment` and moved the UI; Phase 4 deleted the old five. |
| Ask before uncovered decisions | Seven decisions were put to the owner before implementation (recorded below). |
| Test + migrate after each phase, stop | Each phase ended with tests, `bench --site sejel_uat migrate`, a ≤10-line report and a stop for approval. |
| Arabic UI / English code | All user-facing strings Arabic and RTL-safe; identifiers/comments English. |
| Existing conventions | `V.RESOURCES` slug pattern, `SC` scoping helpers, DocType controller style, FrappeTestCase tests. |

## Decisions taken with owner approval

1. Anomaly baseline = **max prior `invoiced_qty`** at the station.
2. Manual-invoice ageing anchored on **`shipment_date`**.
3. Unmeasured receipt flag = **`confirm_unmeasured=1`** API flag.
4. Deposit balance grouped **per station, then summed**.
5. `Sejel Company` gets **full CRUD on Shipment** in addition to permlevel 1.
6. `Sejel Company` **bypasses station scoping** like Sejel Manager.
7. Anomaly confirmation enforced at **API level** (model-level save remains warning-only).
8. Company users identified by **shipments-scoped `my_access` endpoint** (auth.py untouched).
9. Old shipment/delivery routes kept as **aliases** to unified screens.
10. Marketing Company CRUD placed in **Settings**, visible to admin/company/manager.
11. Phase 4: `Shortage Claim` **removed**; old report endpoints/screens **deleted**; obsolete test deleted, historical patches/scripts left untouched.

## Phase status

| Phase | Delivered | Verification |
|---|---|---|
| 1 — Backend | 4 Marketing Company settings fields; `Shipment` DocType + controller (rules 1–10, anomaly warnings, query balance); `Sejel Company` role + permlevel-1 perms; patch `v3_shipment_setup`; 14 unit tests | 14/14 OK, migrate OK |
| 2 — API | `shipments` CRUD slug + delegation; `my_access`, `check_anomaly_warnings`; 3 reports; Excel + RTL A4 print; UAT nginx rewrites; 12 API tests | 12/12 OK, migrate OK, 403 anonymous probes |
| 3 — Frontend | One unified `ShipmentForm.vue`; list, 3 report screens, Marketing Company CRUD; `useShipmentAccess`; hub/route/nav updates; UAT build+deploy | build OK, 12/12 asset needles, 26 backend tests OK |
| 4 — Cleanup | Deleted 5 DocTypes, old endpoints/routes/screens; rewrote Station Deposit balance, dashboard alert, scoping, balance report; docs updated | 26/26 backend tests OK, migrate removed 5 orphan DocTypes, build+deploy clean |

## Acceptance tests (all automated)

| # | Acceptance test | Where |
|---|---|---|
| 1 | Company shipment, deposits disabled → saves, no company field values | `test_shipment.py::test_invoiced_qty_must_be_positive` / `test_deposit_requires_company_module_and_unit_price`; API visibility in `test_shipment_api.py::test_manager_and_supervisor_detail_omit_company_fields` |
| 2 | Invoice optional / required by company setting; appears in anomalies | `test_shipment.py::test_invoice_number_optional_by_default_and_required_by_company_setting`; `test_shipment_api.py::test_anomalies_report_detects_every_reason` |
| 3 | Manual invoice → sales number completes | `test_shipment.py::test_manual_invoice_requires_number_and_tracks_sales_number` |
| 4 | pre=10,000 / post=48,200 / invoiced=40,000 / stated=1,000 → 38,200 / 1,800 / 800, flagged | `test_shipment.py::test_pre_post_measurements_are_subtracted_and_post_before_pre_rejected`; company report + anomalies API tests |
| 5 | post<pre rejected; received with no quantity rejected | `test_shipment.py::test_pre_post_measurements_are_subtracted_and_post_before_pre_rejected`, `test_received_requires_measurement_or_explicit_confirmation` |
| 6 | Manager/supervisor direct API cannot see `unit_price`/`deposit` | `test_shipment_api.py::test_manager_and_supervisor_detail_omit_company_fields` |
| 7 | Deposit on `deposits_enabled=0` company rejected | `test_shipment.py::test_deposit_requires_company_module_and_unit_price` |
| 8 | Deposit 100,000 + two shipments → correct balance; edit updates immediately | `test_shipment.py::test_deposit_balance_is_computed_and_updates_immediately`; `test_shipment_api.py::test_company_report_includes_measurement_and_balance_when_enabled` |
| 9 | 2× largest previous shipment → warning; saves only with confirmation | `test_shipment.py::test_anomaly_warnings_are_structured_and_non_blocking`; `test_shipment_api.py::test_anomaly_requires_confirmation_at_api_level` |
| 10 | Bound user cannot read/write/report another station | `test_shipment_api.py::test_bound_supervisor_cannot_cross_stations` |

## Final UAT state (verified by SQL on `sejel_uat_db`)

- Sejel DocTypes: **31**; `Shipment` rows: **0**; `Sejel Company` role present; 7 `Shipment` DocPerm rows.
- Old DocType metadata deleted; physical tables `tabDelivery`, `tabShipment Schedule`, `tabStock Entry`, `tabStock Entry Detail`, `tabShortage Claim` remain empty (Frappe does not drop tables on DocType deletion).
- Marketing Company settings columns: 4 present.
- UAT SPA entry `index-BkIkg-Nx.js`; fresh-asset check found 0 required strings missing and 0 stale strings in 85 JS chunks.

## Open items / deviations (not fixed by this task)

1. `auth.py` still maps `Sejel Company` to SPA role `supervisor`, so company users land in Simple Mode; the shipments screens remain reachable via direct URLs and the Settings link once `my_access` resolves.
2. `build.sh` copies assets into the app's shared `public/assets` directory (also served by production nginx static); no production bench/site command was run, but the asset files are shared on disk.
3. Historical patch `v2_fuel_consolidation.py`, `pilot_cleanup.py`, `reset_utils.py` still mention deleted DocTypes by design; a fresh-site install would need them updated.
4. Out-of-scope defects carried over from the baseline doc: broken `/shifts/:id/reopen` and `/corrections` nginx rewrites, nonexistent `Owner` role, unbound live supervisor, plaintext public ports, uncorrected 31.9M-litre phantom sale, `DashboardView` undefined `selectedDate`.
5. New shipment tables have zero rows on UAT; a real deposit→shipment→balance cycle on live data is still required before production rollout.

# Sejel — Current System Documentation

**Status:** as-built / verified against code and live databases on **2026-11-27**
**Scope:** the fuel-station management system served from the Frappe bench at `/home/frappe/bench` (apps `frappe` + `sejel_app`), its PostgreSQL sites, and the Vue 3 SPA whose source lives in `/root/projects/Sejel/sejel/frontend/src`.
**Companion docs:** `DOCUMENTATION.md` (Sept 2026 baseline — now partly stale), `docs/BUSINESS_INVARIANTS.md`, `docs/UX_REVIEW.md`, `docs/QA_ROUND_3_REPORT.md`, `docs/QA_ROUND_4_REPORT.md`, `docs/SIMPLE_MODE_REPORT.md`, `docs/superpowers/reviews/*`.

> **Important:** the older `DOCUMENTATION.md` describes 26 DocTypes and a role/permission matrix that no longer matches the deployed system. Where they conflict, **this document reflects the live code and live `tabDocPerm` rows**. Section 8 lists the known drift explicitly.

> **Stabilization update (2026-11-27):** production was promoted to the new code (`bench migrate` + production SPA build + `sejel-bench` restart + nginx `reopen`/`corrections` rewrites). `Sejel Company` now maps to its own SPA role and is **fail-closed** (unbound company user sees nothing). A fresh install was proven (`65/65` tests, then site dropped). UAT evidence run: **32/32 checks**. Security gate (ports/HTTPS/2FA/station bindings) is deliberately **still pending**. See `docs/SHIPMENT_REBUILD_STATUS.md` and `docs/DEPLOYMENT.md`.

> **Deposit balance update (2026-12-29):** a deposit-balance dashboard indicator + `/app/reports/deposit-balance` record screen were added on UAT (arrival-based deduction), with an accessibility/older-user readability pass. See `docs/DEPOSIT_BALANCE_RECORD.md`. Production promotion is pending.
>
> **Phase 4 update (2026-11-27):** the shipments module was rebuilt end-to-end on `sejel_uat`. `Shipment` is now the single shipment DocType; `Shipment Schedule`, `Delivery`, `Stock Entry`, `Stock Entry Detail` and `Shortage Claim` were removed (metadata deleted; physical DB tables remain, empty, by Frappe convention). DocType count is **31**. New role `Sejel Company` carries permlevel-1 fields. See `docs/SHIPMENT_REBUILD_STATUS.md` for the full spec/decision/acceptance record. Shipment-related passages marked **historical** below describe the pre-rebuild system and are kept only for context.

---

## Source aliases used throughout

| Alias | Path |
|---|---|
| `API/` | `/home/frappe/bench/apps/sejel_app/sejel_app/sejel_app/api/` |
| `DT/` | `/home/frappe/bench/apps/sejel_app/sejel_app/sejel_app/doctype/` |
| `V` | `API/views.py` · `R` = `API/reports.py` · `D` = `API/dashboard.py` · `SC` = `API/scoping.py` |
| `AU` | `API/auth.py` · `IN` = `API/income.py` · `SG` = `API/shift_gen.py` · `CR` = `API/crud.py` · `UX` = `API/ux.py` |
| `FE/` | `/root/projects/Sejel/sejel/frontend/src/` |
| `NG` | `/etc/nginx/sites-enabled/sejel` (SPA :8004) and `/etc/nginx/sites-enabled/sejel-test` (UAT :8007) |
| `ROOT/` | `/root/projects/Sejel/` |

All line references are `file:line` against these paths.

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [Architecture and deployment](#2-architecture-and-deployment)
3. [Data model — DocTypes and data structures](#3-data-model--doctypes-and-data-structures)
4. [Data flows and workflows](#4-data-flows-and-workflows)
5. [Screen inventory (Vue SPA)](#5-screen-inventory-vue-spa)
6. [Users, roles and permission mapping](#6-users-roles-and-permission-mapping)
7. [Blockers, defects and shortcomings](#7-blockers-defects-and-shortcomings)
8. [Documentation drift](#8-documentation-drift)
9. [Appendix A — API endpoint quick reference](#appendix-a--api-endpoint-quick-reference)
10. [Appendix B — how to verify / regenerate](#appendix-b--how-to-verify--regenerate)

---

## 1. Executive summary

Sejel is an Arabic-first **fuel-station operations system**: pump readings and daily cash-up, reconciliation of sales vs. collections, fuel supply shipments with deposit-backed invoices, tank dipping/transfers, expenses, and reporting. It is delivered as a **Vue 3 single-page app plus a custom Frappe v15 backend** on PostgreSQL.

| Fact | Current state |
|---|---|
| Backend | Frappe v15, custom app `sejel_app`, 31 DocTypes (Phase 4), ~4,200 lines of API code |
| Sites | `sejel.local` (production, port 8002) and `sejel_uat` (UAT, port 8008) |
| Frontend | Vue 3 + Vite + Pinia, 88 leaf screens under `/app/*`, cookie+CSRF auth |
| Live data | 1 station, 66 shifts, 408 meter readings, 65 reconciliations, 95 vouchers |
| Roles | 4 custom roles (`Sejel Manager`, `Sejel Finance`, `Sejel Supervisor`, `Sejel Company`); System Manager acts as admin |
| Isolation | Station binding via `User.sejel_station`; only bound supervisors are actually restricted |
| Biggest risk | Security gate still open (plaintext public ports, no HTTPS/2FA, unbound live supervisor); the 31.9M-litre phantom sale was corrected in Nov 2026, but two days still have zero collections |

**Key architectural characteristic:** the system is *not* using ERPNext DocTypes. It uses its own DocTypes; there is no stock ledger, no submittable documents in practice, and no scheduler/worker. Business rules live in DocType controllers and whitelisted API functions, not in `hooks.doc_events` (which is commented out).

---

## 2. Architecture and deployment

### 2.1 Runtime topology

```
Browser (same-origin)
  │  /app/*            Vue 3 SPA (static)            nginx :8004 (live) / :8007 (UAT)
  │  /api/*            rewritten to /api/method/sejel_app.api.<module>.<func>
  ▼
Frappe bench  /home/frappe/bench
  ├─ site sejel.local  (PostgreSQL _730feba3f0c64c86)               :8002  [systemd sejel-bench.service]
  │    redis cache :13002 · queue :11002 · socketio :9002
  └─ site sejel_uat    (PostgreSQL sejel_uat_db)                    :8008  [unsupervised nohup]
```

| Component | Value |
|---|---|
| Bench | `/home/frappe/bench` (`apps.txt` = `frappe`, `sejel_app`) |
| DB | PostgreSQL 14 (`db_type: postgres` in both site configs) |
| Live service | `systemctl status sejel-bench` — ExecStart runs `bench --site sejel.local serve --port 8002 --noreload` plus Redis + SocketIO |
| UAT service | **no enabled unit**; `nohup bench --site sejel_uat serve --port 8008` (PID 3470533). `sejel-test-uat2.service` exists but is failed (`oom-kill`, 2026-10-24) |
| Other benches on this VPS (out of scope) | `erpnext-base` :8000 (ERPNext), `diwan-base` :8001 (DIWAN HR SaaS) |
| CORS | Pinned to `http://102.213.180.186:8004` (`hooks.py:11`) |
| Scheduler / workers | **Disabled** — `hooks.py:191-203` commented; no Sejel RQ worker process |
| Backups | OS cron `30 2 * * * /usr/local/bin/sejel-backup.sh` + bench backups every 6 h, both to local `/var/backups/sejel` (no offsite target) |

### 2.2 Frontend build & deploy

- Source: `ROOT/sejel/frontend/src` (Vue 3, Vite, Pinia, axios).
- Build: `npm run build` → `ROOT/sejel/staticfiles/vue/`; `frontend/build.sh` copies hashed assets into `API/../public/assets` (i.e. `sejel_app/public/assets`) and copies `index.html`.
- Production entry (after Phase 0 promotion): `index-BkIkg-Nx.js` + `index-CVtgdbrx.css`. UAT is rebuilt separately into `/var/www/sejel-uat` by `build-uat.sh`; its hash changes per build.
- 669 hashed chunks have accumulated in `staticfiles/vue/assets`; only the entry-referenced subset is live.

### 2.3 Request/authentication model

- No API keys/tokens for the SPA. Login (`POST /api/auth/login/`) establishes a Frappe `sid` cookie and returns a CSRF token (`AU:6-38`); the axios client (`FE/api.js`) sends `X-Frappe-CSRF-Token` on unsafe methods and `withCredentials: true`.
- `auth.restore()` is awaited by the router guard; unauthenticated users are redirected to `/login/` (`FE/router/index.js:149-191`).
- Frappe's `sid` session + DocPerms are the only server-side authorization for most endpoints; a handful of endpoints add explicit `frappe.only_for(...)` (see §6.3).
- `NG` rewrites REST-like SPA paths to whitelisted Frappe methods, e.g. `GET /api/stations/` → `crud_list?resource=stations`, `POST /api/shifts/<name>/close/` → `close_shift`. PATCH is mapped to PUT (`NG:2-4`).

### 2.4 Code modules

| Module | Lines | Responsibility |
|---|---:|---|
| `api/views.py` | 850 | Resource CRUD dispatch, shift close/reopen, income reports, dashboard, station setup wizard, UX wrappers |
| `api/reports.py` | 801 | Daily/monthly/balance/daily-statement, shipment & delivery reports, Excel export |
| `api/dashboard.py` | 678 | Station dashboard payload, KPIs, alerts, tank status, trends |
| `api/scoping.py` | 229 | Station isolation: `scoped_station`, filter injection, read/write station checks |
| `api/crud.py` | 202 | Generic list/detail/create/update/delete helpers; station cascade; numeric overflow handling |
| `api/auth.py` | 146 | Login/logout/me, password administration, SPA role mapping |
| `api/income.py` | 144 | Idempotent cash/voucher/POS leg creation |
| `api/ux.py` | 148 | Client error/feedback telemetry, summary |
| `api/shift_gen.py` | 89 | Shift generation by definition + weekday |
| `install.py`, `pilot_bootstrap.py`, `patches/` | — | `User.sejel_station` guarantee, pilot data, data migrations |

---

## 3. Data model — DocTypes and data structures

**31 DocTypes**, all in module `Sejel App`. None is `issingle`, `is_submittable` or `is_cancelable` in JSON — status fields are ordinary Select fields. Phase 4 deleted 5 pre-rebuild DocTypes and added `Shipment`. The old `Stock Entry` submit/on_submit ledger is gone; deposit balance is now computed by query (`api/shipments.get_deposit_balance`).

**Conventions:** every field list below is complete (fieldnames). Flags: **R** = required, **RO** = read-only, **U** = unique, **P:8** = 8-decimal precision, **D:** = default. Currency fields use `LYD` unless noted. Permission shorthand: **SM** = System Manager, **M** = Sejel Manager, **F** = Sejel Finance, **S** = Sejel Supervisor; `CRW` = create/read/write; `X` = export/report/print/share.

### 3.1 Entity relationships (simplified)

```
Station ─┬─< Island ─< Machine ─< Meter ─< Meter Reading ─┐
         ├─< Tank ─< Tank Reading                          │
         ├─< Tank Transfer (from/to)                       ├─> Shift ─< Reconciliation ─< Shift Fuel Summary
         ├─< Shift Definition ─(generates)> Shift ─────────┤        ├─< Cash Collection / Voucher / POS Record
         ├─< Employee (attendant)                          │        └─< Expense (cash)
         └─< Station Deposit ─< Shipment Schedule ─< Delivery ─< Shortage Claim
                                      │                       └─> Stock Entry ─< Stock Entry Detail
                                      └───────────────────────> Stock Entry (on arrival)
                                                                  └─> allocates against Station Deposit (FIFO)

Fuel Type ─< Fuel Price (frozen into Shift Fuel Summary at close)
Marketing Company ─< Delivery.supplier / Shipment Schedule.supplier
Audit: Meter Reading ─(delete)> Reading Deletion Log ; Shift ─(edit)> Shift Correction Log
Telemetry: User ─< Client Error / Client Feedback
```

### 3.2 Station infrastructure (12 DocTypes)

| DocType | Fields (fieldnames) | Controller behaviour | Links / notes | JSON permissions |
|---|---|---|---|---|
| **Station** | `station_name` R, `address`, `status` R(D:active), `relationship_type` (owned/rented/agency), `marketing_company`, `cash_collection_mode` (during_shift/end_of_shift), `target_cash_amount` D:500, `photo_meter_required`, `day_close_time` (Time), `show_rent` D:1, `column_break_1`, `islands_count` D:2, `machines_per_island` D:2, `meters_per_machine` D:2, `tanks_count` D:4 | `validate()`: converts a `day_close_time` stamped with the current wall clock to `23:00:00`; rejects duplicate station names | `naming_rule = By fieldname`; duplicate name guard | SM full; M `CRW`+X (no delete); S/F read |
| **Island** | `island_name` R, `station` R, `number` R, `status` R(D:active) | `validate()` auto-numbers per station (`MAX(number)+1`) and defaults name to `جزيرة {n}` | unique `(station, number)` | SM full; M `CRW`; S read |
| **Machine** | `machine_name` R, `island` R, `station` R **RO**, `number` R | `validate()` derives station from island, auto-numbers per island, auto-names `مضخة {n}` | unique `(island, number)` | SM full; M `CRW`; S read |
| **Meter** | `machine` R, `meter_code` R, `fuel_type` R, `tank` R, `current_reading` D:0, `status` R(D:active) | `validate()` rejects NaN/negative/`>1e9`; if readings exist, a manual change must equal the last saved `end_reading` within `0.001`. Counter is maintained by `MeterReading` | `current_reading` is a derived cache | SM full; M `CRW`; S read |
| **Tank** | `tank_name` R, `station` R, `fuel_type` R, `capacity` R, `current_level` D:0, `dedicated_to_machine`, `last_reading_date` | `validate()` requires dedicated machine to be at same station. Helpers `level_percent`, `latest_reading()`, `total_sales_liters()`, `total_received()` | `current_level` written by `TankReading.on_update` and `TankTransfer.after_insert` | SM full; M `CRW`; S read |
| **Fuel Type** | `fuel_name` R **U**, `fuel_name_en`, `is_active` D:1 | stub | `autoname = field:fuel_name` | SM full; M X/read; S/F read |
| **Fuel Price** | `fuel_type` R, `selling_price` R, `profit_margin`, `cost_per_liter`, `effective_date` R, `is_active` D:1 | stub | Shift freezes latest active price with `effective_date <= shift.date`; **live has 4 duplicate active «بنزين» rows** | SM full; M `CRW`; F read |
| **Marketing Company** | `company_name` R, `company_name_en` | stub | Supplier on Delivery/Schedule; no dedicated CRUD screen | SM full; M `CRW`; F read |
| **Employee** | `employee_name` R, `station` R, `phone`, `status` R(D:active) | stub | `title_field = employee_name` | SM full; M `CRW`; S read |
| **Expense Category** | `category_name` R, `station`, `is_active` D:1 | stub | Global categories (station empty) remain visible to bound users | SM full; M `CRW`; F read |
| **Voucher Category** | `category_name` R, `value` R, `is_active` D:1 | stub | `Voucher.total_value = count × value` | SM full; M `CRW`; F read |
| **Shift Definition** | `definition_name` R, `station` R, `island`, `start_time` R, `end_time` R, `days` D:`0,1,2,3,4,5,6` (description: 0=Mon..6=Sun), `default_employee`, `is_active` D:1, `description`, `display_order` D:0 | Helpers `day_list()`, `days_display()`. **Convention conflict:** `shift_gen.py:7-12` interprets `days` as `mon..sun` substrings | templates for `generate_shifts` | SM full; M `CRW`; S read |

### 3.3 Operations (5 DocTypes)

| DocType | Fields | Controller behaviour | Links / notes |
|---|---|---|---|
| **Shift** | `shift_name` R, `station` R, `definition`, `employee`, `island`, `date` R, `start_time` R, `end_time`, `is_day_close` D:0, `status` D:scheduled (`scheduled/open/in_progress/submitted/reconciled/closed/cancelled/under_review`), `closed_by`, `closed_at`, `notes` | `validate()` locks fields by status (`submitted` → date/times; `closed` → all core fields), logs changes to Shift Correction Log. `close_shift()` requires `submitted`, deletes old Reconciliation + fuel summaries, validates prices, creates new Reconciliation. `reopen_shift()` only for `submitted`/`closed` and **System Manager only** (Phase 3 fix); archives reconciliation. `refresh_reconciliation()` recomputes totals in place. `create_reconciliation()` + `_create_fuel_summaries()` | Status field, not docstatus; one Reconciliation per shift |
| **Meter Reading** | `shift` R, `meter` R, `attendant`, `start_reading` R, `end_reading`, `liters_sold` D:0, `is_opening`, `photo`, `exception_type` (reset/replacement/other/correction), `exception_authorized_by`, `notes`, `source` D:manual, `recorded_at` | `validate()`: opening baseline flag, `liters_sold = end − start` (0 for opening/start-only), **two-way continuity** by shift-day then recorded_at — mismatch with previous `end` or next `start` requires `exception_type` + `notes`; unexplained backwards counter throws, `reset/replacement` books `end_reading` as sold. `on_update()` recomputes `Meter.current_reading` from latest closed row. `on_trash()` writes a `Reading Deletion Log` and refreshes reconciliation | 288-line controller — the richest validation logic in the app |
| **Tank Reading** | `tank` R, `reading_level` R, `reading_type` D:daily (opening/pre_delivery/post_delivery/daily/other), `recorded_at` R, `recorded_by`, `notes` | `validate()` defaults `recorded_by`; `on_update()` sets `Tank.current_level` and `last_reading_date` | Types feeding pre/post delivery math are entered manually |
| **Tank Transfer** | `station` R, `from_tank` R, `to_tank` R, `fuel_type` R, `quantity` R, `reason`, `status` D:completed, `transfer_date` D:now | `validate()`: tanks differ, same station, same fuel (overwrites own fuel from source), positive quantity; on new rows only checks source level ≥ qty and destination has room. `after_insert()` applies `−qty/+qty` exactly once | `tank_transfer.js` exists |
| **Delivery Request** | `station` R, `fuel_type` R, `requested_quantity` R, `priority` D:normal, `current_level`, `reason`, `status` D:pending, `expected_delivery_date`, `notes` | stub | Status transitions driven by SPA buttons only |

### 3.4 Money, sales and reconciliation (7 DocTypes)

| DocType | Fields | Controller behaviour | Links / notes |
|---|---|---|---|
| **Cash Collection** | `shift` R, `amount` R, `time` R, `received_by`, `income_request` **RO**, `reference`, `notes`, `is_cancelled` D:0, `cancelled_at`, `cancelled_by` | stub; idempotency by `income_request` in `IN` | created by income entry |
| **Voucher** | `shift` R, `category` R, `count` R, `total_value`, `income_request` **RO**, `is_cancelled` D:0 | `validate()` fills `total_value = count × VoucherCategory.value` | — |
| **POS Record** | `shift` R, `total_amount` R, `transaction_count`, `income_request` **RO**, `notes`, `entered_by`, `is_cancelled` D:0 | stub; idempotency by `income_request` | — |
| **Expense** | `station` R, `shift`, `category` R, `amount` R, `expense_date`, `description` R, `paid_to`, `payment_method` D:cash (cash/voucher/other), `attachment`, `status` D:pending, `created_by`, `approved_by` | `validate()` defaults `expense_date`, binds to day-close shift of that date, blocks backdating unless System Manager/Sejel Manager. `on_update()` refreshes Reconciliation for cash expenses pending/approved | Only cash expenses enter reconciliation `net_cash` |
| **Voucher Settlement** | `station` R, `submission_date` R, `total_value` **RO**, `total_count` **RO**, `denom_5/6/7/8` D:0, `status` D:submitted, `paid_amount` D:0, `payment_date`, `payment_reference`, `notes` | `validate()` computes `total_value = 5·d5+6·d6+7·d7+8·d8`, `total_count = Σd`; `outstanding = total_value − paid_amount` | statuses: submitted/paid/partial/disputed/cancelled |
| **Reconciliation** | `shift` R **U**, `station` R, `total_liters`, `expected_sales`, `total_cash`, `total_vouchers`, `total_pos`, `total_collection`, `total_expenses`, `net_cash`, `difference`, `difference_type` (matched/surplus/shortage), `status` D:draft (draft/confirmed), `confirmed_by`, `confirmed_at`, `is_archived` D:0 **RO**, `archived_at` **RO** | `recalculate_totals()` sums fuel summaries, money legs and cash expenses; live updates mostly via `Shift.refresh_reconciliation()` using `db.set_value` (no permission check) | `difference = total_collection − expected_sales`; `net_cash = cash − cash_expenses` |
| **Shift Fuel Summary** | `reconciliation` R, `fuel_type` R, `liters_sold`, `unit_price` (frozen), `expected_sales` | stub | Created/deleted by `Shift`; one row per fuel sold that day. **Not** a child table |

### 3.5 Supply / inventory ledger — **current** (Phase 4)

`Marketing Company` gained four company-module settings: `deposits_enabled` (Check, 0), `require_invoice_number` (Check, 0), `shortage_gap_tolerance_liters` (Float, 200), `pending_invoice_alert_days` (Int, 7). Stations resolve them via `Station.marketing_company`; missing company → defaults.

**Shipment** (new, replaces the old schedule/delivery pair): `station` R, `fuel_type` R, `shipment_date` R, `status` (scheduled/in_transit/received/undelivered, default scheduled), `received_unmeasured` RO, `request_id` RO (idempotency), `notes`; invoice fields `invoice_source` (company/manual), `invoice_number`, `manual_invoice_number`, `sales_invoice_number`, `invoice_status` (complete/pending_number, RO); quantities `invoiced_qty` R, `pre_reading`, `post_reading`, `measured_qty`, `stated_shortage` (0), `measured_shortage` RO, `shortage_gap` RO; company-only permlevel-1 fields `deposit` (Station Deposit) and `unit_price` (Float, precision 8). `validate()` enforces §C rules 1–7, 9, 10; anomaly warnings are computed by `detect_anomalies()` and enforced at the API layer via `confirm_anomaly=1`. Station Deposit no longer stores `allocated_amount` or `balance`; balance is `sum(deposit_amount) − sum(invoiced_qty × unit_price)` over linked shipments, computed by query (per station, then summed).

#### Historical (pre-Phase-4) DocTypes — deleted

The table below is retained for context only. `Shipment Schedule`, `Delivery`, `Stock Entry`, `Stock Entry Detail` and `Shortage Claim` no longer exist in the app metadata; their DB tables remain empty on UAT.

### 3.5h Supply / inventory ledger (historical, 7 DocTypes)

| DocType | Fields | Controller behaviour | Links / notes |
|---|---|---|---|
| **Station Deposit** 🆕 | `station` R, `invoice_number` R, `invoice_date` R, `station_account_number`, `sales_office`, `financial_receipt_number`, `fuel_product`, `deposit_amount` R, `reference`, `notes`, `allocated_amount` D:0 **RO**, `balance` D:0 **RO**, `shipments_count` D:0 | `validate()`: duplicate invoice check; `allocated_amount = Σ submitted Stock Entries (delivery/rent)`; `balance = deposits − allocated`; `shipments_count` from linked schedules | Deposit-first gate for new schedules |
| **Shipment Schedule** 🆕 | `station` R, `deposit`, `invoice_number` R, `fuel_type` R, `supplier`, `quantity` R, `expected_shipping_date` R, `status` D:scheduled, `unit_price` **P:8** (purchase cost), `total_amount` D:0 **RO**, `delivery`, `serial_number` (1–15, PR-15-F-05), `notes` | `validate()` chain: sync invoice/station from deposit → require invoice → **deposit-first for new rows** (or match legacy invoice+station) → force status `scheduled` → sync delivery link → `delivered` requires delivery → `total_amount = quantity × unit_price` → ensure Stock Entry on confirmed arrival. `create_delivery_stock_entry()` builds one Stock Entry + child detail and submits it | 8-decimal cost price; `unit_price` is supplier cost, **not** pump selling price |
| **Delivery** | `station` R, `tank`, `fuel_type` R, `supplier`, `requested_quantity` R, `expected_quantity` R, `received_quantity`, `shortage` D:0, `order_date` R, `arrival_date`, `scheduled_date`, `pre_reading`, `post_reading`, `document_number`, `invoice_number`, `invoiced_amount`, `paid_amount` D:0, `payment_date`, `payment_reference`, `payment_status` D:unpaid, `status` D:ordered (ordered/received/undelivered/transit/claimed/settled/closed), `is_unscheduled` D:0, `shipment_schedule`, `total_allocated` D:0, `remaining_on_truck` D:0 | `validate()` links one schedule (1:1), computes `received = post − pre`, `shortage = max(0, expected − received)`, auto-status `received` when qty>0, and clears arrival for `undelivered`/`transit` | **Does not change `Tank.current_level`**; status/payment fields are data only, no controller automation |
| **Stock Entry** 🆕 | `station` R, `entry_type` R (delivery/rent/adjustment/deposit), `source`, `shipment_schedule`, `total_amount` R, `date` R, `status` D:draft, `remarks`, `details` (Table → Stock Entry Detail) | `validate()` sums child `amount = qty × unit_price`. `on_submit()`/`on_cancel()` apply/revert FIFO allocation of station deposits for `delivery`/`rent` | No UI screen; created server-side on arrival. Calls `submit()` despite JSON not marking submittable |
| **Stock Entry Detail** 🆕 | `item` R, `description`, `quantity` R D:1, `unit_price` **P:8**, `amount` **RO** | stub | only child table with a real parent `Table` field |
| **Fuel Reconciliation** | `tank` R, `station` R, `date` R, `opening_reading` (Tank Reading), `closing_reading` (Tank Reading), `received_quantity` D:0, `transferred_in` D:0, `transferred_out` D:0, `sold_quantity` D:0, `theoretical_level` D:0, `actual_level` D:0, `variance` D:0, `variance_type` D:matched, `status` D:draft, `notes` | `validate()`: `theoretical = opening level + received + in − out − sold`; `variance = actual − theoretical`; type from sign | no live rows |
| **Shortage Claim** | `delivery` R **U**, `shortage_amount` R, `status` D:not_claimed, `claim_date`, `settlement_date`, `notes` | stub — no lifecycle automation | one claim per delivery; live has 0 despite shortage deliveries |

### 3.6 Audit / telemetry (4 DocTypes)

| DocType | Fields | Notes |
|---|---|---|
| **Reading Deletion Log** 🆕 | `reading`, `meter`, `meter_code`, `station`, `station_name`, `shift`, `shift_date`, `recorded_at`, `start_reading`, `end_reading`, `liters_sold`, `is_opening`, `exception_type`, `notes`, `deleted_by`, `deleted_at` — all **RO** | Append-only (no delete permission for M/F); written by `MeterReading.on_trash()` |
| **Shift Correction Log** 🆕 | `corrected_by` **RO**, `corrected_at` **RO**, `field_changed` **RO**, `old_value` **RO**, `new_value` **RO**, `reason` **RO** | `istable=1`, `autoname = CORR-YYYYMMDD-####`. Written with `parentfield="correction_log"`, but **no parent DocType declares that Table field** — rows are orphaned and read back by filtering `parent` (`V:770-778`) |
| **Client Error** 🆕 | `kind` D:error, `message`, `source`, `page`, `stack`, `user_agent`, `session_user`, `request_path`, `occurred_at`, `status` D:open, `admin_notes` | Written by `UX.report_client_error` (`allow_guest=True`, throttled). Live: 5,197 rows, all `open`, 0 triaged |
| **Client Feedback** 🆕 | `rating` (hard/ok/easy), `category`, `comment`, `page`, `user_agent`, `session_user`, `status`, `admin_notes` | Written by `UX.submit_feedback`; live: 0 rows |

### 3.7 Cross-DocType side-effect map

> Rows mentioning `ShipmentSchedule`, `StockEntry` or `Delivery` are **historical** (those DocTypes were removed in Phase 4). Current shipment side effects are: `Shipment.validate()` computes measured shortage/gap, and deposit balance is computed by query (`get_deposit_balance`).

| Trigger | Effect |
|---|---|
| `MeterReading.on_update` / `on_trash` | recompute `Meter.current_reading`; refresh `Reconciliation` + rebuild `Shift Fuel Summary`; on trash also write `Reading Deletion Log` |
| `Shift.close_shift()` | delete old Reconciliation + summaries → validate prices → create new Reconciliation + summaries |
| `Shift.reopen_shift()` | archive Reconciliation (`is_archived=1`), reset shift, write `Shift Correction Log` |
| `TankReading.on_update` | set `Tank.current_level`, `Tank.last_reading_date` |
| `TankTransfer.after_insert` | source `−qty`, destination `+qty` (once) |
| `ShipmentSchedule` status → `delivered` | create + submit one `Stock Entry` (with child detail) |
| `StockEntry.on_submit` / `on_cancel` | FIFO increase/decrease of `StationDeposit.allocated_amount` |
| `record_income_legs` | insert `Cash Collection` / `Voucher` / `POS Record` with stable `income_request` (idempotent retry) |
| `Expense.on_update` | refresh Reconciliation for cash expenses |
| `Delivery.validate` | shortage computation + 1:1 schedule link |
| `setup_station` | atomic wizard creates Station → Islands → Machines → Tanks → Meters (`V:628-748`) |

---

## 4. Data flows and workflows

### 4.0 Current shipment flow (Phase 4)

```mermaid
flowchart TD
  A[Marketing Company settings<br/>require_invoice_number / deposits_enabled / tolerances] --> B[Shipment created via unified SPA form]
  B --> C{invoice_source}
  C -->|company| D[invoice_number required only if company setting=1;<br/>else optional → pending_number]
  C -->|manual| E[manual_invoice_number required;<br/>pending_number until sales_invoice_number added]
  D & E --> F[Quantity measurement:<br/>pre+post → measured_qty = post − pre<br/>or direct measured_qty]
  F --> G[measured_shortage = max 0, invoiced − measured;<br/>shortage_gap = measured_shortage − stated_shortage]
  G --> H{API anomaly check}
  H -->|warning| I[SPA confirm dialog → confirm_anomaly=1]
  H -->|clear| J[POST /api/shipments/ with request_id]
  I --> J
  J --> K[Shipment saved; status received needs<br/>measured_qty or confirm_unmeasured=1]
  K --> L[Company report: measured/shortage/gap + deposit balance<br/>Station report: invoice, date, qty only]
  K --> M[Anomalies report: missing invoice, stale manual,<br/>|gap| > tolerance, received_unmeasured]
  J --> N[Deposit balance by query:<br/>deposits − Σ invoiced_qty × unit_price]
```

API surface: `/api/shipments/` CRUD (slug in `V.RESOURCES`), `/api/shipments/anomaly-check/`, `/api/shipments/my-access/`, `/api/reports/shipments-monthly-station/` (+ `/export/`, `/print/`), `/api/reports/shipments-monthly-company/`, `/api/reports/shipments-anomalies/`. All endpoints enforce role + station checks server-side (`_require_roles`, `check_station`, `check_station_payload`, `R._resolve_report_stations`); company-only fields are stripped from every non-company list/detail/report response.

### 4.1 Shipments / supply (historical, pre-Phase-4)

```mermaid
flowchart TD
  A[Station Deposit created<br/>invoice_number, amount] --> B[Shipment Schedule line<br/>PR-15-F-05 serial 1-15]
  B -->|deposit-first validate| C{new row?}
  C -->|yes| D[must link deposit<br/>or match existing invoice+station]
  C -->|legacy| E[editable with invoice only]
  D --> F[status = scheduled<br/>total_amount = qty × unit_price (8dp)]
  E --> F
  F --> G[Delivery created / unified ShipmentForm]
  G -->|link_schedule 1:1| H[Delivery.validate:<br/>received = post − pre;<br/>shortage = max(0, expected − received)]
  H --> I{arrival confirmed?}
  I -->|no| J[status: scheduled/dispatched/transit/undelivered]
  I -->|yes| K[PUT schedule status=delivered, delivery=<id>]
  K --> L[ShipmentSchedule creates Stock Entry<br/>entry_type=delivery, status=submitted]
  L --> M[StockEntry.on_submit: FIFO allocate<br/>StationDeposit.allocated_amount += total_amount]
  M --> N[BalanceReport / MonthlyBalance<br/>deposits − stock entries]
  H --> O{shortage > 0?}
  O -->|yes| P[Shortage Claim — manual, no automation]
```

**Step details (source-cited):**

1. **Deposit** — `POST /station-deposits/` (`crud_list`) → `StationDeposit.validate()`: duplicate invoice guard, `allocated_amount` from submitted `delivery`/`rent` Stock Entries, `balance = deposits − allocated`, `shipments_count` from schedules (`DT/station_deposit/station_deposit.py:6-46`).
2. **Unified form** — `FE/views/inventory/ShipmentForm.vue` toggles `schedule` vs `delivery`; four routes share it (`/inventory/shipments/create`, `/inventory/deliveries/create`, `/inventory/shipment-schedules/create`, `/inventory/shipments/:id`). Arrival mode is entered with `?type=arrival&schedule=<id>` and a `تأكيد الاستلام` checkbox (`ShipmentForm.vue:224-226,466-488`).
3. **Deposit-first** — `DT/shipment_schedule/shipment_schedule.py:28-47`: new rows require a linked deposit or an existing deposit with matching invoice+station; invoice number and station are forcibly synced from the deposit on every save (`:17-22`); `status` forced to `scheduled` on create (`:49-51`). `unit_price` is 8-decimal supplier cost (`DT/shipment_schedule/shipment_schedule.json:68-74`).
4. **1:1 delivery link** — `DT/delivery/delivery.py:11-39`: a delivery cannot be linked to two schedules, a schedule cannot already have another delivery; invoice/fuel/supplier are copied from the schedule when missing.
5. **Arrival** — SPA patches schedule to `delivered` (`:466-488`); server creates one Stock Entry per schedule, guarded by `frappe.db.exists(...)` (`DT/shipment_schedule/shipment_schedule.py:84-123`). The Stock Entry has detail line `{item: fuel_type, quantity, unit_price, amount}` and is submitted, which allocates the deposit FIFO by `invoice_date` (`DT/stock_entry/stock_entry.py:18-69`).
6. **Reports** — `R.monthly_balance_report()` (`R:385-432`) shows deposits, shipment costs, rent (hidden if `Station.show_rent=0`), adjustments and running balance. `R.monthly_shipments_report()` merges schedules+deliveries avoiding double counting (`R:734-786`); `R.delivery_print_report()` flags unscheduled deliveries as `مرحلة` (`R:501-522`).
7. **Important gap:** a Delivery never writes `Tank.current_level`. Tank levels change only via `TankReading.on_update()` and `TankTransfer.after_insert()`. Stock Entry is a **money/document ledger**, not a stock movement. Shortage claims have no automated lifecycle (`DT/shortage_claim/shortage_claim.py` is a stub).

### 4.2 Sales / cash-up (readings → money legs → reconciliation → settlement)

```mermaid
flowchart TD
  A[Day opens: ensure-day-close / open shift] --> B[Pump readings POST /meter-readings/]
  B --> C[liters_sold per meter;<br/>continuity + exception checks]
  C --> D[POST /api/income/ once per form<br/>with stable request_id]
  D --> D1[Cash Collection]
  D --> D2[Voucher × denominations]
  D --> D3[POS Record]
  D1 & D2 & D3 --> E[POST /shifts/id/close/]
  E --> F[Reconciliation:<br/>total_liters, expected_sales = Σ liters × frozen price]
  F --> G[difference = collection − expected<br/>matched / surplus / shortage]
  F --> H[Shift Fuel Summary per fuel]
  G --> I[DailySales / DailyStatement / Monthly reports]
  D2 --> J[Voucher Settlement (denoms 5/6/7/8) → paid/partial]
  K[Expense] -->|cash, pending/approved| G
```

**Step details:**

- **Income entry** (`IN:8-126`): `record_income_legs()` accepts `shift`, `cash_amount`, `coupon_legs[]`, `epayment_amount`, `epayment_count`, `request_id`. It checks `income_request` before each insert, so retrying a submission never double-books a leg. Money rows are created with `docstatus = 0` (drafts).
- **Closing** (`DT/shift/shift.py:45-62`): requires shift `status == "submitted"`; sets `closed_by/closed_at`; deletes any prior Reconciliation and its Shift Fuel Summary rows; `_validate_prices_configured()` blocks close if a fueled type has no price; then `create_reconciliation()`.
- **Reconciliation math** (`DT/shift/shift.py:81-149,253-324`): `total_liters = Σ MeterReading.liters_sold`; `expected_sales = Σ liters × frozen price` (latest active Fuel Price with `effective_date <= shift.date`, fallback earliest); `total_collection = cash + vouchers + POS` (non-cancelled, **no docstatus filter** — API rows are drafts); `difference = collection − expected`; `net_cash = cash − cash_expenses`; `difference_type` ∈ matched/surplus/shortage. Note `Reconciliation.recalculate_totals()` uses a `docstatus=1` filter and therefore yields different numbers if called directly.
- **Corrections** — editing/deleting a reading or cash expense after close calls `Shift.refresh_reconciliation()` (`DT/meter_reading/meter_reading.py:184-192`, `DT/expense/expense.py:58-71`), which recomputes via `db.set_value` (no permission check) and rebuilds fuel summaries.
- **Daily sales** (`V:490-574`) sums collections by `DATE(creation)` joined to `Shift.station` — **creation date, not shift date**, so backdated entries land on the typing day. Daily statement (`R:591-670`) groups Reconciliation rows joined to Shift by `s.date` and carries running totals.

### 4.3 Inventory (dipping, transfers, reconciliation)

- **Tank reading** — `POST /tank-readings/` → defaults `recorded_by`, writes `Tank.current_level` + `last_reading_date` (`DT/tank_reading/tank_reading.py:6-13`). Dashboard computes tank status (`empty ≤1%`, `critical <10%`, `low <20%`, `full ≥98%`) and alerts (`D:50-63,348-392`); `SimpleHome` uses a ≤20% low badge while several full-mode screens use ≤15% (inconsistent).
- **Transfer** — `POST /tank-transfers/` → same tank/station/fuel/positive checks, source/destination capacity checked only on create, levels applied once in `after_insert()` (`DT/tank_transfer/tank_transfer.py:23-80`).
- **Fuel reconciliation** — `POST /fuel-reconciliations/` → `theoretical = opening level + received + in − out − sold`, `variance = actual − theoretical` (`DT/fuel_reconciliation/fuel_reconciliation.py:9-26`). Live has no rows.
- **Shortage claims** — created manually through generic CRUD; status options exist but no controller automation.

### 4.4 Shifts and day close

1. `Shift Definition` (weekday string) → `POST /api/generate-shifts/` (`SG:15-89`) creates `Shift` rows with `status = scheduled`; duplicates skipped; emergency mode ignores weekday filter.
2. Activation is manual via `PUT /shifts/{id}/ {status:'open'}`, then `in_progress`/`submitted`; `POST /api/ensure-day-close/` (`V:349-412`) idempotently creates the day-close container (`start = end = day_close_time`, fallback `23:00:00`) and returns `closed` so the SPA refuses new entries.
3. Readings are entered via `/readings` (primary) or `SimpleReadings` (operator mode); the `Day Close` action is only shown to `canCloseDay()` roles.
4. Close → Reconciliation (above). Reopen → archive + correction log; only System Manager (the role check for `Owner` at `DT/shift/shift.py:68-69` references a role that does not exist in the app).
5. Reading deletion → `Reading Deletion Log` + counter recompute (`DT/meter_reading/meter_reading.py:221-288`).

### 4.5 Station isolation (cross-cutting data flow)

`API/scoping.py` is the enforcing layer:

| Function | Role |
|---|---|
| `scoped_station()` (`SC:4-20`) | returns `User.sejel_station` for bound users; returns `None` (i.e. **no restriction**) for Administrator/Guest, System Manager, Sejel Manager — and for **any user without a binding** |
| `apply_to_filters()` (`SC:79-110`) | injects `station` into list queries; resolves child types through parent chains (`shift`, `reconciliation`, `tank`, `machine`, `delivery`); global doctypes stay visible |
| `explicit_station_filter()` (`SC:52-76`) | translates explicit `?station=` per doctype (a 2026-10-03 incident dropped these filters and exposed all 32 readings — `V:93-103`) |
| `check_station()` / `check_station_payload()` (`SC:168-181,213-229`) | reject reads/writes of another station; no-op for unbound users |
| `R._resolve_report_stations()` (`R:17-35`) | bound station wins; a foreign explicit station throws `PermissionError` |
| `D._station_scoped_id()` (`D:21-47`) | dashboard equivalent incl. role |

Called from CRUD list/detail (`V:280-338`), close/ensure-day-close (`V:343,369`), dashboard (`V:418`, `D:91`), daily sales (`V:497`), shift generation (`SG:28-35`) and every report. **Not called** by `record_income_legs` (`IN`), `reopen_shift`, `shift_corrections`, `setup_station`, `_enrich_shortage_claims`, or the User create/update paths.

---

## 5. Screen inventory (Vue SPA)

**Phase 4 changes:** `ShipmentForm.vue` is now one form (three collapsible sections: الأساس / الفاتورة / قياس الاستلام) for both manager and Simple Mode; it replaces the old `ShipmentForm`, `SimpleDelivery` and `DeliveryDetail` screens. New screens: `/inventory/shipments` list, `/reports/shipments-monthly-station` (with Excel + RTL A4 print), `/reports/shipments-monthly-company`, `/reports/shipments-anomalies`, `/settings/marketing-companies`. Old `/inventory/deliveries/*` and `/simple/delivery` remain aliases to the new form/list. InventoryHub/ReportHub cards and the SimpleHome delivery card were updated; company cards are gated by `/api/shipments/my-access/`.

**Route base:** `createWebHistory('/app/')`; 88 leaf screens + 2 layout parents (historical count — several old shipment screens were removed in Phase 4). Router: `FE/router/index.js`. No per-route `meta.roles` exist — role gating is in the global guard, layouts, hubs and individual views.

### 5.1 Simple Mode (operator)

| Route | Screen | Purpose / DocTypes | Gate |
|---|---|---|---|
| `/simple/` | `SimpleHome` | Day dashboard: close-day, 4 action cards, KPIs, shift status, low-tank badges (≤20%), today log | close-day = `canCloseDay`; delivery + manager link = `isManagerLevel` |
| `/simple/readings` | `SimpleReadings` | One number per gun; previous value RO; exception only for backwards reading; single save | day-closed check |
| `/simple/income` | `SimpleIncome` | Cash + coupons 5/6/7/8 + POS, idempotent `request_id` | day-closed check |
| `/simple/tank-reading` | `SimpleTankReading` | Tank select + level (`reading_type: daily`) | bound station |
| `/simple/delivery` | `SimpleDelivery` | Direct delivery only (`is_unscheduled:1`, `shipment_schedule:''`), 20k/40k shortcuts | **`isManagerLevel` only** |

Layout: `FE/layouts/SimpleLayout.vue` — minimal header, no sidebar, phone-width card. Non-manager-level users land here (`landingPath()` in `FE/utils/roles.js`).

### 5.2 Dashboard / readings / infrastructure (manager mode)

| Route group | Screens | Notes |
|---|---|---|
| `/` | `DashboardView` | 7 KPIs, station map, tanks, readings, alerts, quick actions, Excel export; uses `/api/dashboard-station/` |
| `/readings`, `/readings/deletions` | `ReadingsView`, `DeletionLogList` | Primary reading entry with corrections + audit; deletion log append-only |
| `/stations`, `/stations/create`, `/stations/setup-wizard`, `/stations/:id`, `/stations/:id/edit` | Station list/form/wizard/detail | Wizard creates full station topology atomically |
| `/islands`, `/machines`, `/meters`, `/tanks` (+ create/edit/detail) | Infrastructure CRUD | Removed from sidebar; reached via StationDetail tabs |
| `/employees` (+ create/edit) | Employee CRUD | Reached via StationList |

### 5.3 Shifts

| Route | Screen | Notes |
|---|---|---|
| `/shifts`, `/shifts/day`, `/shifts/create`, `/shifts/:id` | ShiftList, ShiftDayView, ShiftForm, ShiftDetail | Detail has editable fields, reconciliation, correction log, reopen; close = `canCloseDay` |
| `/shifts/definitions` (+ create/edit) | DefinitionList/Form | Templates; out of sidebar |
| `/shifts/:id/readings` | `ReadingForm` | Legacy reading entry (different continuity contract) |
| `/shifts/:id/close` | `CloseShift` | **Dead stub** — no close action |
| `/shifts/gaps` | `MeterGapReport` | Client-side gap detection (one request per meter) |

### 5.4 Finance

| Route group | Screens | Notes |
|---|---|---|
| `/finance` | `FinanceIndex` | Hub of 8 cards; sidebar-gated to admin/manager/finance |
| `/finance/income` | `IncomeEntry` | Cash/voucher/POS with `request_id` idempotency |
| `/finance/daily-sales` | `DailySales` | Daily money report (station-isolated) |
| `/finance/fuel-prices` | `FuelPriceList` | Inline price create; older prices deactivated |
| `/finance/cash`, `/vouchers`, `/pos` | Cash/Voucher/POS lists | Read-only ledgers |
| `/finance/expenses` (+ create/edit) | Expense CRUD | Backdate restriction server-side |
| `/finance/settlements` (+ create/detail) | Settlement CRUD | Denominations 5/6/7/8; mark paid/partial |
| `/finance/deposits` (+ create/edit) | Deposit ledger | Deposit-first source; `shipments_count`, balance |
| `/finance/reconciliations` (+ detail) | Reconciliation list/detail | Difference, per-fuel summary, Excel export |

### 5.5 Inventory / shipments

| Route | Screen | Notes |
|---|---|---|
| `/inventory` | `InventoryHub` | 7 cards, **role-filtered**: deliveries/tank readings/requests = all; transfers/shortages = admin+manager; fuel recon + schedules = admin+manager+finance |
| `/inventory/deliveries` (+ `:id`) | DeliveryList / DeliveryDetail | Detail has `undelivered`/`transit`/`received` buttons; **does not link the schedule → Stock Entry** (diverges from unified form) |
| `/inventory/shipments/create`, `/deliveries/create`, `/shipment-schedules/create`, `/shipments/:id` | `ShipmentForm` (unified) | Type toggle, deposit-first, 8-decimal price, arrival confirmation |
| `/inventory/tank-readings` | TankReadingList | Dipping + inline add |
| `/inventory/transfers` (+ create) | TransferList/Form | Same-station/same-fuel |
| `/inventory/shortages` | ShortageList | Read-only |
| `/inventory/fuel-reconciliation` | FuelReconciliationList | Theoretical vs actual |
| `/inventory/requests` (+ create/detail) | Supply request CRUD | Status buttons approve→dispatched→received/cancel |
| `/inventory/shipment-schedules` | ShipmentScheduleList | Serial, invoice, 8-dp price, `استلام` arrival link |

### 5.6 Reports / settings / guide

| Route group | Screens | Notes |
|---|---|---|
| `/reports` | `ReportHub` | 7 cards; daily + inventory = all; daily-statement/monthly/balance/shipments/delivery-print = admin+manager+finance |
| `/reports/daily`, `/daily-statement`, `/monthly`, `/inventory`, `/balance`, `/delivery-print`, `/shipments` | 7 reports | Daily statement = 14-column daily ledger with running totals |
| `/settings/users` (+ create/edit) | UsersList/UserForm | Password reset, enable/disable, role, `sejel_station` binding |
| `/settings/reference-data` | ReferenceData | Fuel types, voucher categories, expense categories (**no Marketing Company UI**) |
| `/guide` | GuideView | 9-section Arabic operating manual |

### 5.7 Navigation and gating summary

- **Manager mode sidebar** (`FE/layouts/DefaultLayout.vue:203-263`): الرئيسية; العمليات (readings/shifts/stations); المالية (finance/income/expenses); المخزون (inventory); التقارير (reports/gaps); الإعدادات (users/reference-data/guide).
- **Shared role helpers** (`FE/utils/roles.js`): `MANAGER_LEVEL_ROLES = ['admin','manager','owner','finance']`, `isManagerLevel()`, `canCloseDay()`, `canSee(user, roles)`.
- **Hub gates are cosmetic only** — child routes have no `meta.roles`, so a supervisor can open `/inventory/transfers` or `/reports/balance` directly by URL. Server DocPerms are the only real backstop.
- **API client** (`FE/api.js`): axios `baseURL:'/api'`, `withCredentials:true`, CSRF header on unsafe methods, auto-injects `station` from `localStorage['sejel-current-station']`; response interceptor unwraps `{message:…}` and does **not** redirect on 401/403.
- **Stores:** only `auth` (user, restore/login/logout, getters) and `station` (current station, persisted selection). Telemetry (`FE/telemetry.js`) posts visits/JS errors/failed or slow (>3 s) calls to `/api/ux/client-error/`.

### 5.8 Screen-level defects worth knowing

1. `SimpleDelivery.vue` bypasses the unified deposit-first shipment flow (direct delivery only).
2. `DeliveryDetail.vue` duplicates arrival confirmation with a divergent payload (`shortage_quantity`/`delivery_date` instead of `shortage`/`arrival_date`) and never patches the schedule → Stock Entry.
3. Hub role gates are not router gates (see above).
4. `CloseShift.vue` is a dead screen.
5. `DashboardView.vue:276` uses an undefined `selectedDate` variable in a shipment link; it also retains dead aggregate-mode code.
6. `DepositForm.vue` ignores `?station=` links from `ShipmentForm`.
7. Low-tank threshold differs between `SimpleHome` (≤20%) and full-mode screens (≤15%).
8. `EmployeeForm.vue` drops `position` on edit; `SettlementList.vue` edit link points to an unregistered route; `UserForm.vue` still offers `role = "owner"`, which the backend maps to `Sejel Supervisor`.
9. `App.vue` still checks `localStorage.access_token` (leftover from an abandoned token auth).
10. `TodayPanel.vue` deep links with `?meter=` are not honoured by `ReadingsView.vue`.

---

## 6. Users, roles and permission mapping

### 6.1 Roles

31 roles exist after adding `Sejel Company` (mostly Frappe stock roles). The application-specific roles are:

- **Sejel Manager** (`sejel_manager`)
- **Sejel Finance** (`sejel_finance`)
- **Sejel Supervisor** (`sejel_supervisor`)
- **Sejel Company** (`sejel_company`, added in Phase 1) — read/write on Shipment permlevel 1, company reports, CRUD on Station Deposit and Marketing Company. It bypasses station scoping like Sejel Manager (`SC.scoped_station()`); `auth.py` does not map it, so the SPA uses `/api/shipments/my-access/` instead.

There is **no `Sejel User` role** and **no `Owner` role** in either database or in app source, despite docs/UI referencing them. All roles have `two_factor_auth = 0`. `tabRole Profile` and `tabUser Permission` are empty (0 rows) on both sites.

SPA role mapping (`AU:111-127`): Frappe roles → SPA role with precedence Manager → Finance → Supervisor → System Manager; `station_id` is returned only for supervisors; `is_staff = role == 'admin'`. System Manager is presented as `admin` in the SPA.

### 6.2 Live users

| User | Site(s) | Enabled | `sejel_station` | Roles | Last login |
|---|---|---|---|---|---|
| Administrator | both | yes | — | 25 stock roles incl. System Manager, Administrator, All | 2026-10-26 / 10-10 |
| Guest | both | yes | — | Guest | — |
| `admin@sejel.ly` | both | yes | — | **live:** System Manager; **UAT:** System Manager + all 3 Sejel roles | 2026-11-19 / 11-18 |
| `owner@sejel.ly` | both | yes | — | Sejel Manager | 2026-10-28 / 10-09 |
| `emp@sejel.ly` | both | yes | **NULL** | Sejel Supervisor | 2026-10-05 / 10-09 |
| `operator1@sejel.ly` | UAT only | yes | `35hvmhvci6` | Sejel Supervisor | 2026-11-18 |
| `qa-r4-fin@sejel.ly`, `qa-r4-sup@sejel.ly` | UAT only | **no** | — | Finance / Supervisor | 2026-10-09 |

### 6.3 Live DocType permission matrix (`tabDocPerm`, both sites identical)

Legend: **R** read, **W** write, **C** create, **D** delete, **X** export/report/print/share; `—` no row. `if_owner = 0` everywhere; `tabCustom DocPerm` empty.

| DocType | System Manager | Sejel Manager | Sejel Supervisor | Sejel Finance |
|---|---|---|---|---|
| Shipment (permlevel 0) | R W C D X | R W C | R W C | R W C |
| Shipment (permlevel 1: `deposit`, `unit_price`) | R W C X | — | — | — |
| Station | R W C D X | R W C X | R | R |
| Shift | R W C D X | R W C | R W C | — |
| Meter Reading | R W C D X | R W C | R W C | R W C |
| Cash Collection | R W C D X | R W C | R W C | R W C |
| Voucher | R W C D X | R W C D X | R W C | R W C |
| Voucher Settlement | R W C D X | R W C | — | R W C |
| POS Record | R W C D X | R W C D X | R W C | R W C |
| Expense | R W C D X | R W C | R | R W C |
| Expense Category | R W C D X | R W C | — | R |
| Reconciliation | R W C D X | R W C | — | R |
| Delivery | R W C D X | R W C | R | R W C |
| Shipment Schedule | R W C D X | R W C | R | R W C |
| Station Deposit | R W C D X | R W C | R | R W C |
| Tank | R W C D X | R W C | R | — |
| Tank Reading | R W C D X | R W C | R W C | — |
| Tank Transfer | R W C D X | R W C | R W C | — |
| Fuel Reconciliation | R W C D X | R W C | — | R |
| Shortage Claim | R W C D X | R W C | — | R |
| Stock Entry | R W C D X | R W C | R | R W C |
| Fuel Type | R W C D X | R X | R | R |
| Fuel Price | R W C D X | R W C | — | R |
| Employee | R W C D X | R W C | R | — |
| User | R W C D X (+ permlevel 1) | — | — | — |

**Sejel Company column (Phase 4):** full CRUD on `Shipment` at permlevel 0, read/write/create/export/report at permlevel 1, full CRUD on `Station Deposit` and `Marketing Company`, and access to all three company/station shipment reports. Legacy rows above do not carry this role; assume `—` for it unless stated.

**Practical reading:** delete is System-Manager-only almost everywhere (exceptions: Voucher and POS Record grant delete to Sejel Manager). Finance can write money legs and shipment invoices but cannot see tanks/employees. Supervisors can enter readings and transfers but cannot read Reconciliation.

### 6.4 Explicit role gates in code (beyond DocPerms)

| Check | Location |
|---|---|
| `frappe.only_for([System Manager, Sejel Manager, Sejel Finance, Sejel Supervisor])` on dashboard | `D:91` |
| System Manager only: `admin_set_user_password` | `AU:74-75` |
| System Manager only: `ux_summary` | `UX:114-115` |
| `frappe.has_permission("Station","delete")` before cascade delete | `CR:131-132` |
| Manager/System Manager only: backdated Expense | `DT/expense/expense.py:48-56` |
| System Manager or role `Owner` (nonexistent): `Shift.reopen_shift()` | `DT/shift/shift.py:68-69` |
| Client-side: `canCloseDay`, manager-level landing, hub card `canSee()` | `FE/utils/roles.js` |

### 6.5 Effective permission model — summary

1. **System Manager / Administrator / Guest** bypass station isolation entirely (`SC:14-20`).
2. **Sejel Manager** bypasses station isolation; broad CRUD, almost no delete.
3. **Sejel Finance** is station-bound only if `sejel_station` is set (live: no finance user at all); can write money/shipment docs, read Reconciliation.
4. **Sejel Supervisor** is station-bound only if `sejel_station` is set (live `emp@` is **unbound** → effectively unrestricted); can write readings, income legs, transfers; cannot read Reconciliation.
5. Station binding is a single `User.sejel_station` custom Link field, created by `install.after_install` / `after_migrate` (`install.py:8-42`) because a fresh install previously lost the patch-created field.

---

## 7. Blockers, defects and shortcomings

Priority labels: **P0** blocks correctness/security, **P1** high, **P2** medium/operational. Evidence markers: **[LIVE]** confirmed in production data/config, **[CODE]** confirmed in source, **[DOC]** documented claim, **[STALE]** docs no longer match.

### P0

**B1. [LIVE] Phantom 31.9-million-litre sale — CORRECTED 2026-11-27.**
Meter reading `6fqbru2crs` (meter `2a749tl9si`, 2026-10-07) had `end=35,445,662` and `liters_sold=31,909,302`; the digits match a dropped decimal point in `3,544,566.x`. With owner approval the pair was corrected to `7 Oct end = 3,544,562` and `8 Oct start = 3,544,562`, both marked `exception_type = correction` with Arabic audit notes. Before/after evidence: `/var/backups/sejel-stabilization/2026-11-27/oct7_oct8_{before,after}.txt`; DB backup `20261127_221245-*`. Reconciliation `34ct3ki4an` went from `31,971,689 L / 4,795,753.35 LYD` to `70,589 L / 10,588.35 LYD`. The reading chain is now continuous. This is no longer an open blocker.

**B2. [LIVE] Closed days booked litres but zero collections — partially resolved.**
The phantom component of 7 Oct was removed in the B1 correction. Remaining: 7 Oct `70,589 L / 10,588.35 LYD expected, 0 collected`; 8 Oct `106,254 L / 15,938.10 LYD expected, 0 collected` (was 93,074 L before this meter's 13,180 L was rebooked); 12 Nov `90,290 L → −13,543.50`. Their shifts have 0 cash/voucher/POS rows. This is now a **collection-entry** issue, not a reading error, and still affects client-facing reports.

**B3. [LIVE] Station isolation inert for the only live supervisor.**
`emp@sejel.ly` has `Sejel Supervisor` but `sejel_station = NULL`; `tabUser Permission` = 0 rows. `scoped_station()` returns `None` for unbound users (`SC:4-20`), so `check_station()`, filter injection and payload checks are all no-ops. There is no finance user live. Claims in `BUSINESS_INVARIANTS.md` §8.1 and `PILOT_HANDOFF_AR.md` §6.2 (“supervisor/finance → assigned station only”) are not true in production.

**B4. [LIVE/CODE] Authorization gaps in report and detail APIs.**
Report functions in `R` use raw `frappe.db.sql` with station scoping but **no `has_permission`/`only_for`** — any authenticated user can request `/api/method/sejel_app.api.reports.monthly_report?...` and read financial data DocPerms deny them. `crud_detail()` GET (`V:313-338`) uses `frappe.get_doc()` (no read-permission check) with only `check_station()` (a no-op for unbound users). Guest probes get 403, but “logged in” is the only barrier.

**B5. [LIVE] Public plaintext exposure and weak credentials.**
`ss -tlnp`: Frappe 8002/8008 and nginx 8004/8007 bind `0.0.0.0`; `curl` to the public IP `102.213.180.186` returns HTTP 200 for `frappe.ping` on all four. `ufw` inactive, iptables `INPUT ACCEPT`, no TLS on nginx. `sites/sejel.local/site_config.json` has `"disable_password_policy": 1`; auth only enforces `len(password) >= 6` (`AU:100-101`); all roles have 2FA off; UAT with known QA users is publicly reachable on 8008 (attack probes including `../../etc/passwd` appear in `/home/frappe/sejel_uat_serve.log`).

### P1

**B6. [LIVE] 80,000 L of declared shortages with no claims.** Two of three Deliveries (`gvfgvah26e` 2026-11-21, `lvf30jvson` 2026-11-01) have `received_quantity = 0`, `shortage = 40,000`, yet `status = received`; `tabShortage Claim` is empty and no Tank Reading was recorded.

**B7. [LIVE/CODE] Broken/fragile API contracts.**
- SPA calls `POST /shifts/:id/reopen/` and `GET /shifts/:id/corrections/`, but `NG:227-250` has no rewrite for them (only `/close/`), so they fall through to generic detail parsing with `name = "<id>/reopen"`. The whitelisted functions (`V:763-778`) are only reachable via direct `/api/method/` calls.
- `Shift.reopen_shift()` was fixed in Phase 3: System Manager only, throws `PermissionError`; nginx routes for `reopen`/`corrections` now exist on both sites.
- `POST /deliveries/` without `shipment_schedule` can raise `AttributeError` at `DT/delivery/delivery.py:12`; SPA works around it by sending `''` (`SIMPLE_MODE_REPORT.md:71`).
- `POST /shifts/:id/close/` must be **bodyless** (Frappe form_dict quirk; query args ignored with a JSON body).
- `GET /api/method/frappe.handler?cmd=` malformed public requests produce fresh 500s in UAT `tabError Log` (2026-11-27 13:00/13:03).

**B8. [LIVE] Telemetry flooding and untriaged.** `tabClient Error` has 5,197 rows on live (4,937 visits, 167 api_fail, 85 slow, 8 error), **100% `open`, 0 with `admin_notes`**. Includes 8 × dynamic-import chunk load failures, 19 × `UnboundLocalError: cannot access local variable '_'`, 14 × `Unknown resource: reports`. The endpoint is `allow_guest=True` with only an in-process hourly throttle — an unauthenticated public write surface.

**B9. [LIVE] Newer financial/supply stack entirely unexercised.** Zero rows on both sites for Station Deposit, Shipment Schedule, Stock Entry, Voucher Settlement, Shortage Claim, Fuel Reconciliation, Tank Transfer, Shift Definition, Shift Correction Log. Live also has zero Tank Readings. `docs/SHIPMENT_INVOICE_AND_DEPOSITS_PLAN.md` still has all Phase 1–4 checkboxes unchecked, and the 2026-10-28 wiring review says “do not start implementation until the adjustments are in the spec”. Any claim that deposit→shipment→ledger works has **no live data behind it**.

**B10. [LIVE] UAT serving is fragile.** `sejel-test-uat2.service` failed with `oom-kill` and is not enabled; UAT runs under unsupervised `nohup` (won't survive reboot). Nginx :8007 serves the SPA from `/tmp/opencode/browser-uat/vue-test` (temp dir). `sejel_uat_serve.log` is full of external probes.

**B11. [LIVE] QA was historically run against production despite the “:8007 only” rule.** Live `tabClient Error` contains QA sessions (`qa-r4-sup@`, `qa-r4-fin@`, `supvNNNN@`) and duplicate-station errors for QA Edge Station / QA Test Station (2026-10-01→03). Current live station list is clean, but the guardrail was breached.

**B12. [LIVE/CODE] UI/permission defects.** Manager cannot delete his own mistakes (delete is System Manager-only); `UserForm` offers `role = "owner"` but backend maps it to Sejel Supervisor; `EmployeeForm` drops `position` on edit; `SettlementList` edit link is unregistered; `CloseShift.vue` is a stub; hub gates are cosmetic; two reading-entry screens coexist with different contracts; `DepositForm` ignores `?station=`; `ReferenceData` omits Marketing Company; low-tank thresholds disagree (20% vs 15%).

### P2

**B13. [LIVE] Duplicate active fuel prices.** Four identical active «بنزين» prices effective 2026-10-03 (`fk2vukbunn`, `gucqmi5gcf`, `fnamo5pl4u`, `ippqd97ulc`) plus one diesel and one older بنزين. `_frozen_price()` picks the later date but duplicates make selection nondeterministic; values happen to match today.

**B14. [LIVE] Deletion audit trail unreviewed.** 24 `Reading Deletion Log` rows, all `deleted_by = admin@sejel.ly` (2026-10-24, 11-14, 11-16; 8 each), no recorded approval.

**B15. [LIVE] Single point of backup.** OS cron + bench backups write DB dumps and file archives to `/var/backups/sejel` on the same VPS; no offsite/remote target found. A host-level failure loses all copies. No scheduler/worker for Sejel (hooks commented out).

**B16. [LIVE] Asset sprawl / stale build artifacts.** 669 hashed chunks in `sejel/staticfiles/vue/assets` (655 JS); only the entry-referenced subset is live. Historical chunk-load failures appear in telemetry.

**B17. [LIVE] Single-station production limits isolation assurance.** The selector, bound-user restriction and cross-station report isolation can only be meaningfully exercised on UAT's 10 fixture stations.

**B18. [CODE] Orphaned child rows.** `Shift Correction Log` is written with `parentfield="correction_log"` but no parent DocType has that Table field — rows are only retrievable by filtering `parent`.

**B19. [CODE] Dead/unreachable code.** `D._aggregate_payload()` never called; `D:402` checks `Reconciliation.status == "submitted"` while valid values are `draft/confirmed` → `reconciliation_pending` alert unreachable; `Shift Definition.days` conventions conflict between controller and `shift_gen.py`; `RL` request logger writes secrets/PII to `/tmp` if ever imported (currently dormant); `IN._friendly()` has an empty loop; `SC`/`R` station checks are bypassed by several endpoints (§4.5).

---

## 8. Documentation drift

| Older doc claim | Live reality |
|---|---|
| 26 DocTypes | **31** after Phase 4 cleanup (Shipment added; Shipment Schedule, Delivery, Stock Entry, Stock Entry Detail, Shortage Claim removed) |
| Role `Sejel User` | Does not exist; live supervisor is `Sejel Supervisor` |
| Role `Owner` in UserForm / reopen gate | Does not exist in backend role map |
| Manager has CRUD everywhere | Delete is System Manager-only (except Voucher/POS) |
| Finance read-only on Meter Reading | Live grants Finance R+W+C |
| `gap_reason` field on Meter Reading | Field does not exist; it is `exception_type` + `notes` |
| “Offsite backups” | Backups are local-only (`/var/backups/sejel`) |
| `POST /deliveries/` AttributeError open | Schema now has `shipment_schedule` on both sites (fixed) |
| `is_archived` schema drift open | Field exists on both sites (fixed) |
| `BUSINESS_INVARIANTS.md` cites Django paths (`apps/shifts/services.py`) and “zero test_*.py” | Backend is Frappe; test modules exist under `sejel_app/tests/` and the Shipment doctype folder |
| Old docs describe 5 shipment DocTypes (Schedule/Delivery/Stock Entry/Detail/Shortage Claim) | Removed in Phase 4; single `Shipment` DocType, 31 app DocTypes total |
| Old docs say Station Deposit stores `allocated_amount`/`balance` | Fields removed; balance computed by query over linked Shipments |
| Old docs list 3 Sejel roles | 4 — `Sejel Company` added with permlevel-1 access |
| Historical patches (`v2_fuel_consolidation`), `pilot_cleanup.py`, `reset_utils.py` still name deleted DocTypes | Deliberately left as migration history by user decision; they would need updating before a fresh-site install |

---

## Appendix A — API endpoint quick reference

All paths below are SPA-facing (nginx rewrites to `frappe.client` method calls). Direct `/api/method/sejel_app.api.<module>.<func>` also works.

| Endpoint | Method | Function | Purpose |
|---|---|---|---|
| `/api/auth/login/`, `/logout/`, `/me/`, `/set-user-password/` | POST/GET | `AU.login/logout/get_me/admin_set_user_password` | Session + CSRF; password admin (System Manager) |
| `/api/{resource}/`, `/api/{resource}/{name}/` | GET/POST/PUT/DELETE | `V.crud_list/crud_detail` | 32 resource slugs; station-scoped |
| `/api/shifts/{name}/close/` | POST (bodyless) | `V.close_shift` | Close shift → Reconciliation |
| `/api/ensure-day-close/` | POST | `V.ensure_day_close` | Idempotent day-close shift |
| `/api/generate-shifts/` | POST | `V.generate_shifts` | Generate shifts from definitions |
| `/api/shifts/{id}/reopen/`, `/corrections/` | POST/GET | `V.reopen_shift/shift_corrections` | **No nginx rewrite — broken from SPA** |
| `/api/income/` | POST | `IN.record_income_legs` | Idempotent cash/voucher/POS legs |
| `/api/meter-readings/` etc. | CRUD | `V.crud_*` | Generic DocType CRUD |
| `/api/reports/daily/`, `/monthly/`, `/daily-statement/`, `/balance/`, `/monthly-shipments/` | GET | `V` → `R` | Financial & shipment reports |
| `/api/reports/daily-sales/` | GET | `V.daily_sales` | Daily money totals |
| `/api/station-tank-summary/`, `/total-received/`, `/delivery-print/` | GET | `V` → `R` | Inventory reports |
| `/api/dashboard-station/`, `/api/dashboard/` | GET | `D.dashboard_station`, `V.get_dashboard` | Dashboard payload (role-gated) |
| `/api/reports/deposit-balance/` | GET | `SG.get_deposit_balance_record` | Arrival-based deposit balance + record; company-only (see `DEPOSIT_BALANCE_RECORD.md`) |
| `/api/setup-station/` | POST | `V.setup_station` | Atomic station wizard |
| `/api/export/?view=station\|reconciliation\|shift` | GET | `R.export_station_excel_endpoint` | Excel export |
| `/api/ux/client-error/`, `/api/ux/feedback/` | POST | `UX.report_client_error/submit_feedback` | Telemetry (guest allowed for errors) |

**Resource slugs (`V:12-48`):** stations, islands, machines, meters, tanks, fuel-types, fuel-prices, marketing-companies, employees, shift-definitions, shifts, reading-deletion-logs, meter-readings, cash-collections, vouchers, pos-records, expenses, expense-categories, voucher-settlements, reconciliations, shift-fuel-summaries, deliveries, delivery-requests, station-deposits, shipment-schedules, stock-entries, tank-readings, tank-transfers, fuel-reconciliations, shortage-claims, voucher-categories, users.

---

## Appendix B — how to verify / regenerate

```bash
# Server health
systemctl status sejel-bench
su - frappe -c "cd /home/frappe/bench && bench --site sejel.local execute frappe.ping"

LIVE_DB=_730feba3f0c64c86   # from sites/sejel.local/site_config.json

# Live DocPerm matrix (read-only)
su - postgres -c "psql -d $LIVE_DB -c 'SELECT parent, role, read, write, create, delete FROM \"tabDocPerm\" ORDER BY parent, role'"

# Station bindings / roles
su - postgres -c "psql -d $LIVE_DB -c 'SELECT name, enabled, sejel_station FROM \"tabUser\"' "
su - postgres -c "psql -d $LIVE_DB -c 'SELECT parent, role FROM \"tabHas Role\" WHERE parent LIKE \"%@sejel.ly\"'"

# Record counts (example)
su - postgres -c "psql -d $LIVE_DB -c 'SELECT COUNT(*) FROM \"tabMeter Reading\"'"

# DocType catalog
python3 - <<'PY'
import json,glob
for p in sorted(glob.glob('/home/frappe/bench/apps/sejel_app/sejel_app/sejel_app/doctype/*/*.json')):
    d=json.load(open(p))
    print(d['name'], '|', ','.join(f['fieldname'] for f in d['fields']))
PY

# Corrected reading pair (B1 — 2026-11-27)
su - postgres -c "psql -d $LIVE_DB -c 'SELECT name,start_reading,end_reading,liters_sold FROM \"tabMeter Reading\" WHERE name IN (\"6fqbru2crs\",\"pqfiqfsk0d\")'"

# SPA build & deploy
cd /root/projects/Sejel/sejel/frontend && npm run build && bash build.sh
```

> All queries above are read-only. For UAT, set `LIVE_DB=sejel_uat_db` and use the `sejel_uat` site.

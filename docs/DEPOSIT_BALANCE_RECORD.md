# Deposit Balance Record & Dashboard Indicator

**Added:** 2026-12-29 · **Status:** built and verified on `sejel_uat` only; production not promoted.

Client request: *"a balance record and an indicator in the dashboard that gets deducted after new
shipments arrive"*, plus a simpler interface for older non-technical staff and an accessibility pass.

## 1. What "balance" means here

The only balance a Shipment actually reduces is **deposit money (LYD)**: a marketing company prepays a
`Station Deposit`, and each received shipment consumes part of it as `invoiced_qty × unit_price`.

```
balance (arrival-based)   = Σ deposit_amount − Σ(invoiced_qty × unit_price) for status = "received"
pending allocations       = Σ(invoiced_qty × unit_price) for scheduled / in_transit shipments
balance_including_pending = balance − pending allocations   (matches the legacy query balance)
```

Tank litres are **not** deducted by an arrival (arrivals increase stock; sales/dips reduce it), so the
feature deliberately reports money, not fuel volume.

Nothing new is stored: every number is derived from `Station Deposit` + `Shipment` rows, so the record
can never drift from the documents (the backend remains the single source of financial truth).

## 2. Backend

| Where | Change |
|---|---|
| `sejel_app/sejel_app/doctype/shipment/shipment.py` | new `get_station_deposit_balance(station)`: totals, `balance`, `pending_total`, `last_arrival`, and a chronological `entries[]` ledger with running balance (deposits `+`, received shipments `−`). Pending shipments are listed with `deducted: false` and `balance: null`. |
| `sejel_app/api/shipments.py` | new whitelisted `get_deposit_balance_record(station)`, gated to `System Manager` / `Sejel Company` and station-scoped like the other shipment endpoints. |
| `sejel_app/api/dashboard.py` | `dashboard_station()` now allows `Sejel Company` (it already resolved company scoping but was blocked by `only_for`), and the payload carries `deposit_balance` **only** for `admin` (System Manager) and `company` roles — every other role gets `null` (fail closed, matching the permlevel-1 money fields). |

The existing `get_deposit_balance()` (all linked shipments, used by `shipments_monthly_company`) is
unchanged, so existing reports and acceptance tests keep their behaviour.

## 3. API

```
GET /api/reports/deposit-balance/?station=<station>
```

Returns `{ enabled, currency, deposit_total, deducted_total, pending_total, balance,
balance_including_pending, last_arrival, entries[], station, station_name }`.

**nginx:** the SPA reaches it through a new UAT rewrite in `/etc/nginx/sites-enabled/sejel-test`
(backup: `sejel-test.bak-pre-deposit-balance`):

```nginx
location ^~ /api/reports/deposit-balance/ {
    proxy_pass http://127.0.0.1:8008/api/method/sejel_app.api.shipments.get_deposit_balance_record;
    ...
}
```

> **Production promotion requirement:** the same block (pointing at `127.0.0.1:8002`, `Host sejel.local`)
> must be added to `/etc/nginx/sites-enabled/sejel` **before** the new SPA is deployed to `:8004`.
> Without it the record screen gets `417 Unknown resource: method`. Not done yet — promotion is pending
> explicit owner approval.

## 4. Frontend

| Screen | Change |
|---|---|
| Dashboard (`TodayPanel.vue`) | large deposit-balance card at the top: remaining balance, last arrival deduction and date, link to the record. Renders only when the backend sends a non-null `deposit_balance`. |
| `/app/reports/deposit-balance` (`BalanceRecordView.vue`) | new screen: current balance, last deduction, pending note, deposit/deduction totals, chronological movements with running balance. |
| Sidebar (`DefaultLayout.vue`) | `رصيد الودائع` link, visible to `admin` and `company`; role badge now shows `شركة التوريد` instead of the English `company`. |
| Icons (`icons.js`) | added `truck` and `report` (previously fell back to the info icon). |

## 5. Accessibility & older-user readability pass

- Global `:focus-visible` outline (survives controls that used `focus:outline-none`) in `style.css`.
- `ConfirmDialog` is now a real dialog: `role="dialog"`, `aria-modal`, Escape, Tab trap, focus restore.
- `DrawerBase` got `role="dialog"`, `aria-modal`, focus trap, initial focus and focus restore.
- Toasts (both layouts + `Toast.vue`) announce via `role="status"/"alert"` + `aria-live`; login errors use `role="alert"`.
- Fixed the desktop sidebar being `aria-hidden="true"`; added `aria-label` to the sidebar nav and station selector.
- Labelled the previously unlabelled filter/editor controls (readings, monthly/daily/daily-statement reports, daily sales, shift day view, tank readings, exception reason/notes, feedback widget).
- Contrast: removed `text-gray-400` (≈2.5:1) from meaningful text in the dashboard/simple-mode components; `green-600` → `green-700`, `primary` chips → `blue-800`/`bg-blue-100`.
- Readability for older users: mobile/body text floor at 12px (14–16px for labels and inputs), 44px tap targets preserved, `HelpTip` is tappable and dismissible with a 28px target.

## 6. Verification (UAT)

```bash
su - frappe -c "cd /home/frappe/bench && bench --site sejel_uat run-tests --app sejel_app"   # 70/70 OK
cd /root/projects/Sejel/sejel/frontend && bash build-uat.sh
cd /root/projects/Sejel/sejel/e2e-tests && QA_BASE=http://localhost:8007 node qa-a11y-verify.js # 11/11 PASS
```

`qa-a11y-verify.js` (added to the repo) checks the dashboard card, the record screen, the smallest
visible font in Simple Mode, failed API requests, and runs **axe-core** (`wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa`) on the dashboard, the record screen and Simple Mode: **0 critical/serious violations**.

UAT demo data (walkthrough fixtures): station `m56csa5v1d` / `walk-station-dep-qvt5mn`, deposit
`m5gd78seoe` = 100,000, one received shipment 20,000 L × 2.5 = 50,000 → **balance 50,000**, one
scheduled shipment 50,000 → **pending 50,000**. The arrival shipment `m5ha1k8p8g` is the one that
triggers the visible deduction.

## 7. Open items

- Production promotion (backend migrate + `build.sh` + nginx block + `sejel-bench` restart) awaits owner approval.
- Security gate still pending (unchanged): plaintext ports, no HTTPS, password policy/2FA, unbound live supervisor.
- The `Sejel Company` dashboard now exposes station KPIs to bound company users (previously denied); confirm this is acceptable to the owner.

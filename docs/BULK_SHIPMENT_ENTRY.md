# Bulk Shipment Entry (same-day arrivals)

**Added:** 2026-12-30 · **Status:** built and verified on `sejel_uat` only; production not promoted.

When several tankers/invoices arrive on the same day, the old form saved one `Shipment` at a time.
The shipment form now has a **«شحنة واحدة / عدة شحنات»** toggle, and the bulk mode records all
arrivals in one pass.

## 1. Backend

| Where | Change |
|---|---|
| `sejel_app/api/shipments.py` | extracted `_insert_shipment(data, station)` (reused by `create` and `create_many` so both enforce identical rules), added `ShipmentAnomalyRequired`, `_parse_rows`, and whitelisted `create_many(station=None, rows=None, confirm_anomaly=0)` |
| `sejel_app/tests/test_shipment_bulk_create.py` | 8 new FrappeTestCase tests: multi-row create, per-row isolation, anomaly confirmation, station consistency, `request_id` idempotency, batch limits, supervisor & company scoping |

**Endpoint:** `POST /api/shipments/bulk-create/` with `{ station, rows: [...], confirm_anomaly?: 1 }`.

- All rows belong to one station (resolved through `_resolve_station`, so station/company binding
  applies); a row naming a different station gets a per-row error.
- Each row is isolated in its own `frappe.db.savepoint`, so one bad row never discards the others.
- Returns `{ station, created: [{row, name, duplicate}], errors: [{row, message, anomaly}],
  requires_confirmation }`.
- Max 50 rows per call. `request_id` per row makes retries idempotent.
- Arrival-based deposit balance (`DEPOSIT_BALANCE_RECORD.md`) automatically reflects every newly
  received row.

**nginx:** UAT got `location = /api/shipments/bulk-create/` in `/etc/nginx/sites-enabled/sejel-test`
(backup `sejel-test.bak-pre-bulk-create`), proxying to
`127.0.0.1:8008/api/method/sejel_app.api.shipments.create_many`.

> **Production promotion requirement:** add the same block to `/etc/nginx/sites-enabled/sejel`
> (pointing at `127.0.0.1:8002`) before deploying the new SPA to `:8004`. Not done yet — pending
> owner approval.

## 2. Frontend

| File | Change |
|---|---|
| `frontend/src/views/inventory/ShipmentBulkForm.vue` | new multi-row form: shared station/date/default status/invoice source, add/remove rows, one row per invoice (fuel, qty, pre/post or measured, status, shortage, company deposit/price), client-side validation, per-row server errors, «تأكيد الكميات» and «استلام دون قياس» toggles, summary toast |
| `frontend/src/views/inventory/ShipmentForm.vue` | «شحنة واحدة / عدة شحنات» toggle on create screens (manager mode and Simple Mode); single-edit flow unchanged |
| `frontend/src/views/inventory/ShipmentList.vue` | `+ عدة شحنات` button |
| `frontend/src/views/dashboard/DashboardView.vue` | `+ عدة شحنات` link next to `+ إضافة شحنة` |

**Discovery:** `?bulk=1` on the shipment create URL (used by the list and dashboard links), or the
mode toggle inside the form. Saved rows are removed from the form and failed rows stay with their
error so they can be fixed without re-entering the good ones.

## 3. Verification (UAT)

```bash
su - frappe -c "cd /home/frappe/bench && bench --site sejel_uat run-tests --app sejel_app" # 78/78 OK
cd /root/projects/Sejel/sejel/frontend && bash build-uat.sh
cd /root/projects/Sejel/sejel/e2e-tests && QA_BASE=http://localhost:8007 node qa-bulk-shipments.js # 12/12 PASS
```

`qa-bulk-shipments.js` verifies the toggle, add/remove rows, client validation, saving two
shipments in one call (checked via the API), shared station, single-form parity, axe-core
(0 critical/serious) and no failed API requests. Regression re-runs: `qa-a11y-verify.js` 11/11,
`qa-tour-verify.js` 17/17, `qa-deck-verify.js` 12/12.

## 4. Related tour fix

The guided tour's first-visit autostart now checks that the user is already on the screen the tour
describes; previously a deep link such as `/app/inventory/shipments/create?bulk=1` could be hijacked
to the dashboard after 1.2 s. The button in the header/sidebar still replays any tour on demand.

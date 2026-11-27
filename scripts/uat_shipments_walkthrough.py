"""Repeatable UAT evidence run for the rebuilt Shipment module.

Run on the UAT bench only:
  su - frappe -c "cd /home/frappe/bench && bench --site sejel_uat console" <<'PY'
  exec(open('/root/projects/Sejel/scripts/uat_shipments_walkthrough.py').read())
  PY

Creates its own companies/stations/users, prints actual outputs for the 10
acceptance cases, verifies field-level hiding, anomaly confirmation, computed
deposit balance, and writes an RTL print template to /tmp/opencode.
"""

import json
import traceback

import frappe
from frappe.utils import add_days, random_string, today
from frappe.utils.password import update_password

from sejel_app.api import auth as auth_api
from sejel_app.api import shipments as api
from sejel_app.api import views, reports
from sejel_app.api.scoping import apply_to_filters

PASSWORD = "Test1234!"
SUFFIX = random_string(6).lower()
RESULTS = []
FIXTURES = {}


def log(label, value):
    line = "{}: {}".format(label, value)
    print(line)
    RESULTS.append(line)


def ok(label, condition):
    log(label, "PASS" if condition else "FAIL")
    return condition


def as_user(user, fn, *args, **kwargs):
    frappe.set_user(user)
    try:
        return fn(*args, **kwargs)
    finally:
        frappe.set_user("Administrator")


def expect_error(label, exc_type, user, fn, *args, **kwargs):
    frappe.set_user(user)
    try:
        fn(*args, **kwargs)
    except exc_type as e:
        log(label, "PASS rejected ({})".format(str(e)[:90]))
        return True
    except Exception as e:
        log(label, "FAIL wrong error {} {}".format(type(e).__name__, str(e)[:90]))
        return False
    finally:
        frappe.set_user("Administrator")
    log(label, "FAIL accepted")
    return False


def new_company(name, deposits):
    return frappe.get_doc({
        "doctype": "Marketing Company", "company_name": name,
        "deposits_enabled": 1 if deposits else 0, "require_invoice_number": 0,
        "shortage_gap_tolerance_liters": 200, "pending_invoice_alert_days": 7,
    }).insert(ignore_permissions=True)


def new_station(name, company):
    return frappe.get_doc({
        "doctype": "Station", "station_name": name, "marketing_company": company.name,
    }).insert(ignore_permissions=True)


def new_user(local, role, company=None, station=None):
    email = "qa.walk.{}.{}@test.local".format(local, SUFFIX)
    data = {
        "doctype": "User", "email": email, "username": email.split("@")[0],
        "first_name": "QA", "send_welcome_email": 0, "user_type": "System User",
        "roles": [{"role": role}],
    }
    if company:
        data["sejel_company"] = company.name
    if station:
        data["sejel_station"] = station.name
    frappe.get_doc(data).insert(ignore_permissions=True)
    update_password(email, PASSWORD)
    return email


def shipment(station, **over):
    data = {
        "doctype": "Shipment", "station": station.name, "fuel_type": FIXTURES["fuel"],
        "shipment_date": today(), "invoice_source": "company",
        "invoice_number": "WALK-" + random_string(5), "invoiced_qty": 40000,
    }
    data.update(over)
    return frappe.get_doc(data).insert(ignore_permissions=True)


def anomaly_codes(payload):
    result = as_user(FIXTURES["company_bound"], api.check_anomaly_warnings, payload)
    codes = []
    for warning in result["warnings"]:
        codes.append(warning["code"])
    return codes


try:
    log("site", frappe.local.site)
    FIXTURES["fuel"] = frappe.get_all("Fuel Type", limit=1, pluck="name")[0]
    company_dep = new_company("walk-dep-" + SUFFIX, True)
    company_nodep = new_company("walk-nodep-" + SUFFIX, False)
    station_dep = new_station("walk-station-dep-" + SUFFIX, company_dep)
    station_nodep = new_station("walk-station-nodep-" + SUFFIX, company_nodep)
    FIXTURES["manager"] = new_user("manager", "Sejel Manager")
    FIXTURES["supervisor"] = new_user("supervisor", "Sejel Supervisor", station=station_dep)
    FIXTURES["company_bound"] = new_user("company", "Sejel Company", company=company_dep)
    FIXTURES["company_unbound"] = new_user("nounbound", "Sejel Company")
    FIXTURES["station_dep"] = station_dep.name
    FIXTURES["station_nodep"] = station_nodep.name
    FIXTURES["company_dep"] = company_dep.name
    FIXTURES["password"] = PASSWORD
    log("fixtures", "companies=2 stations=2 users=4")

    # 1 — company shipment with deposits disabled
    s1 = shipment(station_nodep, invoice_number="WALK-DEPOSIT-OFF-" + SUFFIX)
    d1 = as_user(FIXTURES["manager"], api.get_detail, s1.name)
    ok("case1 no company fields on detail",
       "unit_price" not in d1 and "deposit" not in d1)
    ok("case1 no deposit/price stored", s1.deposit is None and s1.unit_price is None)

    # 2 — invoice optional / required / pending_number / anomalies
    s2 = shipment(station_nodep, invoice_number=None)
    ok("case2 pending_number", s2.invoice_status == "pending_number")
    company_nodep_user = new_user("nodep", "Sejel Company", company=company_nodep)
    anomalies = as_user(company_nodep_user, api.shipments_anomalies, station_nodep.name)
    codes = []
    for row in anomalies["rows"]:
        for reason in row["reasons"]:
            codes.append(reason["code"])
    ok("case2 missing invoice in anomalies", "missing_invoice_number" in codes)
    company_nodep.require_invoice_number = 1
    company_nodep.save(ignore_permissions=True)
    expect_error("case2 setting=1 rejects missing invoice", frappe.MandatoryError,
                 "Administrator", shipment, station_nodep, invoice_number=None)
    company_nodep.require_invoice_number = 0
    company_nodep.save(ignore_permissions=True)

    # 3 — manual invoice then official number
    s3 = shipment(station_nodep, invoice_source="manual", invoice_number=None,
                  manual_invoice_number="PORT-" + SUFFIX)
    ok("case3 manual pending", s3.invoice_status == "pending_number")
    s3.sales_invoice_number = "SALES-" + SUFFIX
    s3.save(ignore_permissions=True)
    ok("case3 manual complete", s3.invoice_status == "complete")

    # 4 — measurement math and gap flag
    s4 = shipment(station_dep, pre_reading=10000, post_reading=48200, stated_shortage=1000)
    log("case4 math", "measured={} measured_shortage={} gap={}".format(
        s4.measured_qty, s4.measured_shortage, s4.shortage_gap))
    ok("case4 math correct", s4.measured_qty == 38200 and s4.measured_shortage == 1800
       and s4.shortage_gap == 800)
    anomalies_dep = as_user(FIXTURES["company_bound"], api.shipments_anomalies, station_dep.name)
    gap_codes = []
    for row in anomalies_dep["rows"]:
        if row.get("name") == s4.name:
            for reason in row["reasons"]:
                gap_codes.append(reason["code"])
    ok("case4 gap flagged", "shortage_gap_over_tolerance" in gap_codes)

    # 5 — bad readings / received without measurement
    expect_error("case5 post<pre rejected", frappe.ValidationError, "Administrator",
                 shipment, station_nodep, pre_reading=48200, post_reading=10000)
    expect_error("case5 received-no-qty rejected", frappe.ValidationError, "Administrator",
                 shipment, station_nodep, status="received")

    # 6 — manager detail/list/report must not expose company fields
    manager_detail = as_user(FIXTURES["manager"], api.get_detail, s4.name)
    sensitive_detail = []
    for key in ("unit_price", "deposit"):
        if key in manager_detail:
            sensitive_detail.append(key)
    from sejel_app.api import views as views_mod
    sensitive_list = []
    for field in views_mod.RESOURCES["shipments"][1]:
        if field in ("unit_price", "deposit"):
            sensitive_list.append(field)
    station_report = as_user(FIXTURES["manager"], api.shipments_monthly_station,
                             11, 2026, station_dep.name)
    blob = json.dumps(station_report, default=str)
    report_leaks = []
    for key in ("unit_price", "deposit", "deposit_amount", "measured_qty", "shortage_gap"):
        if key in blob:
            report_leaks.append(key)
    ok("case6 detail clean", len(sensitive_detail) == 0)
    ok("case6 list fields clean", len(sensitive_list) == 0)
    ok("case6 reports clean", len(report_leaks) == 0)

    # 7 — deposit rejected when company module disabled
    dep_nodep = frappe.get_doc({
        "doctype": "Station Deposit", "station": station_nodep.name,
        "invoice_number": "DEP-NO-" + SUFFIX, "invoice_date": today(),
        "deposit_amount": 100000, "fuel_product": FIXTURES["fuel"],
    }).insert(ignore_permissions=True)
    expect_error("case7 deposit on disabled company rejected", frappe.ValidationError,
                 "Administrator", shipment, station_nodep,
                 deposit=dep_nodep.name, unit_price=2.5)

    # 8 — computed deposit balance, edited qty updates immediately
    dep = frappe.get_doc({
        "doctype": "Station Deposit", "station": station_dep.name,
        "invoice_number": "DEP-YES-" + SUFFIX, "invoice_date": today(),
        "deposit_amount": 100000, "fuel_product": FIXTURES["fuel"],
    }).insert(ignore_permissions=True)
    b1 = as_user(FIXTURES["company_bound"], api.create, {
        "station": station_dep.name, "fuel_type": FIXTURES["fuel"],
        "shipment_date": today(), "invoice_number": "DEP-S1-" + SUFFIX,
        "invoiced_qty": 10000, "deposit": dep.name, "unit_price": 2.5,
    })
    b2 = as_user(FIXTURES["company_bound"], api.create, {
        "station": station_dep.name, "fuel_type": FIXTURES["fuel"],
        "shipment_date": today(), "invoice_number": "DEP-S2-" + SUFFIX,
        "invoiced_qty": 20000, "deposit": dep.name, "unit_price": 2.5,
    })
    before = api.get_deposit_balance(dep.name)
    frappe.db.set_value("Shipment", b1["name"], "invoiced_qty", 20000)
    after = api.get_deposit_balance(dep.name)
    log("case8 balance", "before={} after={}".format(before, after))
    ok("case8 balance computed and live", before == 25000 and after == 0)

    # 9 — 2x anomaly warning, confirm required
    payload = {
        "station": station_dep.name, "fuel_type": FIXTURES["fuel"],
        "shipment_date": today(), "invoice_number": "BIG-" + SUFFIX,
        "invoiced_qty": 40000, "pre_reading": 0, "post_reading": 90000,
    }
    preflight = as_user(FIXTURES["manager"], api.check_anomaly_warnings, payload)
    log("case9 preflight", "requires_confirmation={} codes={}".format(
        preflight["requires_confirmation"], [w["code"] for w in preflight["warnings"]]))
    expect_error("case9 unconfirmed save rejected", frappe.ValidationError,
                 FIXTURES["manager"], api.create, dict(payload))
    created = as_user(FIXTURES["manager"], api.create, dict(payload, confirm_anomaly=1))
    ok("case9 confirmed save", created.get("measured_qty") == 90000)

    # 10 — bound supervisor cross-station isolation
    other = shipment(station_nodep, invoice_number="CROSS-" + SUFFIX)
    expect_error("case10 cross detail", frappe.PermissionError,
                 FIXTURES["supervisor"], api.get_detail, other.name)
    expect_error("case10 cross create", frappe.PermissionError,
                 FIXTURES["supervisor"], api.create, {
                     "station": station_nodep.name, "fuel_type": FIXTURES["fuel"],
                     "shipment_date": today(), "invoice_number": "CROSS-NEW",
                     "invoiced_qty": 1000,
                 })
    expect_error("case10 cross report", frappe.PermissionError,
                 FIXTURES["supervisor"], api.shipments_monthly_station,
                 11, 2026, station_nodep.name)

    # extras — unbound company fails closed, auth role, printer
    unbound_filter = as_user(FIXTURES["company_unbound"], apply_to_filters, "Shipment", {})
    ok("extra unbound company empty list", unbound_filter["station"] == ["in", []])
    expect_error("extra unbound company detail denied", frappe.PermissionError,
                 FIXTURES["company_unbound"], api.get_detail, s4.name)
    has_company_role = "Sejel Company" in as_user(FIXTURES["company_bound"], frappe.get_roles)
    ok("extra company role assigned", has_company_role)

    rendered = as_user(FIXTURES["manager"], api.shipments_monthly_station_print,
                       11, 2026, station_dep.name)
    print_path = "/tmp/sejel_shipment_station_report.html"
    with open(print_path, "w") as handle:
        handle.write(rendered)
    ok("extra print rtl+a4", 'dir="rtl"' in rendered and "size: A4" in rendered)
    leaks = []
    for key in ("unit_price", "deposit_amount", "measured_qty", "shortage_gap"):
        if key in rendered:
            leaks.append(key)
    ok("extra print has no financial/measurement fields", len(leaks) == 0)
    log("print_path", print_path)

    frappe.db.commit()
    FIXTURES["results"] = RESULTS
    with open("/tmp/sejel_walkthrough_fixtures.json", "w") as handle:
        json.dump(FIXTURES, handle, indent=2)
    failures = [line for line in RESULTS if line.endswith("FAIL")]
    log("SUMMARY", "checks={} failures={}".format(len(RESULTS), len(failures)))
except Exception:
    frappe.db.rollback()
    traceback.print_exc()
    print("WALKTHROUGH_FAILED")

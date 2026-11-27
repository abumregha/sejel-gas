# Deployment — single bench, shared code

**Current topology (as of 2026-11-27, promotion completed):** one Frappe bench at
`/home/frappe/bench` serves **both** sites. Phase 0 promoted production to the rebuilt code;
Phases 1–4 were later promoted with a second `migrate`, nginx rewrites and a service restart
after a stale-module `ImportError` (`company_stations`) proved that a restart is mandatory
after every code change on this shared bench.

| Site | Web | SPA (nginx) | Purpose |
|---|---|---|---|
| `sejel.local` | `:8002` | `:8004` → `/root/projects/Sejel/sejel/staticfiles/vue` | production (real user data — treat as such) |
| `sejel_uat` | `:8008` (nohup in the same bench) | `:8007` → `/var/www/sejel-uat` | UAT — **test data only** |

There is **no separate UAT bench**. The Python code and installed apps are shared; UAT is for
testing data, not for testing a different code version. Do not create a second bench.

## Branches and tags (`sejel_app` and `sejel-gas`)

- `develop` / `master` — current deployed code (shipment rebuild).
- `production` / `uat` branches and `prod-pre-shipment-rebuild`, `uat-shipment-rebuild`,
  `pre-promotion-2026-11-27` tags are kept as rollback/history points only.
- GitHub is the rollback source for code; `/var/backups/sejel-stabilization/` and
  `/home/frappe/bench/sites/sejel.local/private/backups/` are the rollback sources for data.
- Fresh-install proof: `bench new-site fresh_test.local --no-setup-db` +
  `install-app sejel_app` → 65/65 tests, then the site and its DB/role were dropped.
  Legacy patches that name removed DocTypes are now guarded.

## Promotion procedure (uat → production)

Because code is shared, "promotion" means: **git pull + migrate + build**.

```bash
# 1. Freeze and back up
git -C /home/frappe/bench/apps/sejel_app tag pre-promotion-<date>
git -C /root/projects/Sejel tag pre-promotion-<date>
su - frappe -c "cd /home/frappe/bench && bench --site sejel.local backup --with-files"
cp -a /root/projects/Sejel/sejel/staticfiles/vue /var/backups/sejel-stabilization/<date>/staticfiles-vue

# 2. Pull the approved code
su - frappe -c "cd /home/frappe/bench/apps/sejel_app && git pull origin develop"
cd /root/projects/Sejel && git pull origin master

# 3. Migrate production DB (DESTRUCTIVE: deletes orphan DocType metadata)
su - frappe -c "cd /home/frappe/bench && bench --site sejel.local migrate"

# 4. Build/deploy the production SPA (writes staticfiles/vue, the :8004 root)
cd /root/projects/Sejel/sejel/frontend && bash build.sh
# build.sh is PRODUCTION ONLY. For UAT use: bash build-uat.sh (writes /var/www/sejel-uat).

# 5. MANDATORY restart (workers run --noreload and cache modules); then verify
systemctl restart sejel-bench
curl -s http://127.0.0.1:8002/api/method/frappe.ping
curl -s http://127.0.0.1:8004/app/ | grep -o 'index-[A-Za-z0-9_-]*\.js'
```

### Pre-migration checklist

1. Backups verified (`sha256sum -c`).
2. Legacy rows exported if old DocTypes are being removed.
3. Business counts recorded before (`Shift`, `Meter Reading`, `Reconciliation`, …) and compared after.
4. Stop immediately if any business count changes; offer rollback, do not improvise fixes.

## Rollback

```bash
cd /home/frappe/bench/apps/sejel_app && git checkout pre-promotion-<date>
cd /root/projects/Sejel && git checkout pre-promotion-<date>
su - frappe -c "cd /home/frappe/bench && bench --site sejel.local restore <backup>.sql.gz --force"
cp -a /var/backups/sejel-stabilization/<date>/staticfiles-vue /root/projects/Sejel/sejel/staticfiles/vue
systemctl restart sejel-bench
```

## Known constraints

- Both sites share one code checkout: a code change or `bench migrate` affects both sites at runtime,
  even if only one site is named in the command. After ANY code edit, restart `sejel-bench` or
  workers may serve a stale mix of old and new modules.
- Production nginx now includes the `reopen`/`corrections` rewrites (applied 2026-11-27 from
  `/tmp/opencode/production-nginx-shift-routes.diff`); the backup is `sejel.nginx.pre-promotion`.
- Security gate is deliberately still pending: plaintext ports, no HTTPS, password policy/2FA,
  and the live supervisor `emp@sejel.ly` still has no `sejel_station` binding.
- UAT `:8008` is an unsupervised `nohup` process; it is not reboot-safe.
- Production `:8004` and UAT `:8007` are plaintext; no HTTPS and no firewall hardening yet.
- Old shipment physical tables (`tabDelivery`, `tabShipment Schedule`, `tabStock Entry`,
  `tabStock Entry Detail`, `tabShortage Claim`) remain after metadata deletion; 3 legacy
  `Delivery` rows are still there and were exported before the 2026-11-27 promotion.

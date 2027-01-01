# Split deployment: main portal + mf.phonemequant.com

Prepared 29-Dec-2026. Nothing has been uploaded.

## 1. Mutual-fund portal

Upload the contents of `mf-portal-deploy.zip` to the document root of
`mf.phonemequant.com`.

The zip contains:

- `index.html` — the complete mutual-fund directory (this is the portal root), with the
  "Goal planning & risk profile" band and a top-level Goal Planner link
- `goal-planner.html` — the Goal Planner, including the NJ Wealth risk-appetite section
- `risk-profile.html` / `risk-profile/index.html` — short URLs for the NJ risk-profile section
- `assets/` — CSS, JS, images and the generated `mf-catalog.json`
- `mutual-funds.html`, `mutual-funds/index.html`, `goal-planner/index.html` — old-path redirects
- `robots.txt`, `sitemap.xml`

After upload check:

- `https://mf.phonemequant.com/` shows the mutual-fund directory
- `https://mf.phonemequant.com/assets/mf-catalog.json` returns the scheme JSON
- `https://mf.phonemequant.com/goal-planner.html` shows the Goal Planner
- `https://mf.phonemequant.com/risk-profile.html` opens the NJ risk-profile section
- The header's **Mutual Funds** item is active, and **Services / SIP Calculator /
  Insurance Guide** go back to the main portal

The current `mf.phonemequant.com` is GoDaddy's "Coming Soon" placeholder. Use its
cPanel `Document Root` value when setting `MF_SERVER_DIR` below. Do not upload the
main site's `insurance.html` into this folder.

## 2. Main portal update

Upload the contents of `main-portal-update.zip` to the main document root
(`/public_html/phonemequant.com/` on the current cPanel).

This update contains only the changed main-site files:

- `index.html` — visual hero image, compact Mutual Funds and Insurance cards on the right,
  links to the two portals; the old Explore Services button is removed
- `assets/hero-family.jpg` / `.webp` — the family/vehicle/protection hero image
- calculator and guide pages — updated mutual-fund and goal-planner links
- `mutual-funds.html`, `goal-planner.html`, and their directory redirects
- `assets/styles.css` — hero image/card styles
- `sitemap.xml`
- `deploy/htaccess-mf.txt` — optional server-level 301 rules

It deliberately **excludes `insurance.html`** so the live insurance app/redirect is not
touched.

## 3. Main-site 301s (optional but preferred)

The HTML redirect pages already work. To make old URLs respond with a proper 301, add
the rules from `deploy/htaccess-mf.txt` to the main-site `.htaccess` inside the
`<IfModule mod_rewrite.c>` block, before the generic Force HTTPS rule.

The target is HTTP because `mf.phonemequant.com` currently has no valid HTTPS
certificate. Enable AutoSSL / Let's Encrypt for the subdomain, then change the target
to HTTPS and update the main links in one pass.

## 4. GitHub Actions route

The workflow at `.github/workflows/deploy-site.yml` now:

1. builds the catalogue into `mf-site/assets/mf-catalog.json`;
2. deploys the main site to `/public_html/phonemequant.com/`, excluding `mf-site/**`;
3. deploys `mf-site/` to `vars.MF_SERVER_DIR`;
4. verifies the mf directory, the mf JSON, the Goal Planner and the main redirects.

Repository settings needed:

- Variable `MF_SERVER_DIR` = the mf subdomain's document root.
- Optional secrets `MF_FTP_SERVER`, `MF_FTP_USERNAME`, `MF_FTP_PASSWORD` if the mf site
  is on a separate cPanel account. If omitted, the workflow falls back to the existing
  main-site FTP secrets.

The workflow cannot run until the changes are committed and pushed. The current
workspace remote (`myphoneme/quant-v1`) is not reachable and the saved GitHub token
returns 401, so push or upload has to be done with the owner's credentials.

> **Update:** section 4 above is superseded. The mf site now deploys with
> `.github/workflows/deploy-mf.yml` (FTPS, same `FTP_*` secrets, server dir
> `/public_html/mf.phonemequant.com/`); no `MF_SERVER_DIR` variable is needed.

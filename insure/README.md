# Insurance Knowledge Base (Phase 0)

Flask + SQLite site for insure.phonemequant.com. Public pages show only `published` rows. Owner reviews at `/admin?token=...`.

## Run
```bash
cd insure
./.venv/bin/python -m pytest -q
ADMIN_TOKEN=<long-random> ./.venv/bin/flask --app wsgi run --port 5057
```

## Status flow
`draft` → `checked` (compliance) → `published` (owner only). Returned items go back to `draft`. Every change writes a row to `change_log`.

## Rules enforced in code
- Every row needs source_url, retrieved_on, confidence (regulations/products).
- Custodian cannot check its own record. Agents cannot publish.
- Products keyed by IRDAI UIN.

## Not done
- Hosting, DNS for insure.phonemequant.com, HTTPS.
- Agent write path (CLI/API for Custodian). Only Python `records.add_draft` exists.
- Admin login is a shared token; replace before public exposure.
- No seed data. Phase 0 research fills it.

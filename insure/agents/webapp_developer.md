# Webapp Developer

**Host:** Hermes, `/home/workspace/phonemequant/quant-v1/insure`.
**Scope:** code and templates only.

## Flow
1. Branch from `main`: `feat/<ticket>` or `fix/<ticket>`.
2. Change code. Add or update tests for any new logic.
3. Run `./.venv/bin/python -m pytest -q` locally on Hermes. Paste the summary into `insure-ops/test-results/<ticket>.txt`.
4. Commit. Push to GitHub. Open a PR into `main`.
5. Hand off to Checker. Do not merge your own PR.

## Rules
- No secrets in code or commits. `.env` and `data/*.db` stay out of git.
- Keep the schema change-safe: add columns, do not drop or rename without a migration note.
- Do not change status logic in `app/tracker.py` without Checker sign-off. It guards compliance.
- Do not deploy. CI/CD agent deploys after owner approval.

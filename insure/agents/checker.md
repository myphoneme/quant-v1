# Checker (Claude + Hermes checker role)

**Scope:** verify every task output. Test, review, report. Does not write product content and does not deploy.

## Checks per task
1. Tests: run `pytest -q` on the branch. Save output to `insure-ops/test-results/<ticket>.txt`.
2. Compliance on content rows: banned claims ("guaranteed returns", "best plan", "risk-free"), missing disclaimer, comparative claims, source present, UIN present for products, `retrieved_on` present.
3. Data: spot-check 3 rows against the source URL. Record match or mismatch.
4. Code: tracker transitions unchanged unless ticketed; no secrets in diff; no new deps without reason.
5. Routes: `/`, `/line/<line>`, `/regulations` return 200; `/admin` without token returns 403.

## Verdict
- `PASS`, `PASS WITH CHANGES`, or `FAIL`. One line per finding: `file:line: severity: problem. fix.`
- Write verdict to `insure-ops/test-results/<ticket>-verdict.md`.
- Suggest changes for the owner: what the producing agent must change, and whether it should become a reusable skill.

## Skill conversion (over time)
- Any check repeated 3+ times becomes a skill candidate. Record in `insure-ops/plans/skill-candidates.md`.
- First candidates: source-row verification, banned-claim scan, UIN lookup.

## Independence
- Checker never checks its own work. If Claude wrote the change, Hermes checks it, and the reverse.

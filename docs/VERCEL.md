# Deploy the full app on Vercel

Use the repository root and the FastAPI framework preset. The Python 3.12
environment and dependencies are pinned in `pyproject.toml`. Vercel loads
`integrated_app:app` and runs `python -m scratch.vercel_build`. The build
verifies the frozen V4 release, generates the site, and overlays the checked-in
V4 manifest and images so the public benchmark keeps its exact hashes.

## Shared storage

Vercel’s Neon integration supplies `DATABASE_URL`. When used, the app
creates distinct Preview and Production schemas. Alternatively, attach a
PostgreSQL database and configure `MS_DATABASE_URL` as a secret in
the intended Vercel environments. Use separate preview and production databases
or database roles with separate default schemas. The connection role must be
able to create the app tables in its schema. Use the provider's TLS-enabled
connection string. Fresh app instances initialize the schema under a transaction
lock. Tasks, PNGs, sessions, and immutable predictions are stored together.

Existing Docker Compose installations continue to use their SQLite volume.
The Vercel deployment starts with a fresh PostgreSQL database. Existing local
Live Inspection sessions and records are not transferred by this deployment.
Set `MS_OPERATOR_TOKEN` and `MS_JUDGE_CODE` only if enabling their protected
workflows.

## Release checks

1. Deploy the fix branch as a preview and wait for Vercel to report Ready.
2. Verify the homepage, `/health`, and `/cases.json`. Check both PNGs in pair `0090`, the matched benchmark, and the public reply downloads.
3. Request a pair from `POST /api/tasks/generate-pair` and retain the session
   cookie. The input PNG must load. Both reveal routes must return 403 before
   predictions and after the first lock. Lock the second answer and verify the
   reveal and its PNG. Verify another session has no reveal access.
4. After merging, rerun the checks on production and compare the deployed Git SHA with `main`. At desktop and phone widths, verify the Evidence pair waits for both images and predictions, the caption leaves the optical proof visible, Reset clears the result, and Reload frozen diagrams recovers from a failed request.

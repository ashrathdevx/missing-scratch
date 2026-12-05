# Release process

| Stage | Gate |
| --- | --- |
| Design | Document the inspection task, expected answer flip, rule for strict pair credit, and geometry assumptions. |
| Build and freeze | Generate diagrams and reference labels. Cross-check geometry and PNG decoding before binding the release manifest. |
| Evaluate | Bind exact prompts, choices, PNGs, model IDs, and input mode to recorded runs. Keep partial runs and repeat trials identifiable. |
| Validate | Run the release and public evidence verifiers, deterministic build comparison, unit and integration tests, and dependency and container scans. Independent human and physical checks follow their own protocols. |
| Deploy | Verify the deployed Git revision, build and health check, frozen pair reveal, all practice links, and live generation in a clean desktop and phone session. |
| Maintain | Keep V4 evidence reproducible. Put changed scored inputs in a new version and preserve the previous manifest and reports. Check database compatibility before rolling back production. |

## Current release

Frozen V4 ships with **1,600 matched API replies**, **200 Haiku image-repeat replies**, and **400 separate Codex CLI replies**. The judge walkthrough uses pair `0090`. The separately recorded Simulator practice uses ten cases. The [evidence index](../evidence/SUBMISSION-EVIDENCE.md) tracks the second independent review sheet, tabletop capture bundle, and separately attributed teammate rebuild that remain pending.

[CI workflow](../.github/workflows/ci.yml) · [Deployment checklist](VERCEL.md) · [Evidence runbook](../evidence/RUNBOOK.md)

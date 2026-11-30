# Submission evidence and verification

| Claim | Artifact | Scope |
|---|---|---|
| The frozen inputs can be inspected | [Manifest and PNGs](../datasets/v4/) | 200 scenes, 100 pairs. The manifest fixes each question, ordered options, image hash and answer. |
| The rendered images support the frozen answers | [PNG audit](../site/pixel-audit.json) and [geometry checks](../site/validation-v4.json) | All 200 decoded to the reference answers. A ±3 pixel perturbation flagged scene `0070-0`. Automated decoding and human readability are separate. |
| The release builds reproducibly | [Original rebuild](../site/reproduction.json) and [follow-up rebuild](../site/reproduction-operator.json) | Both records report 200 matching images. A separately attributed teammate run is pending. |
| A model can mark a hidden target visible | [Full-run evidence](../site/v4-evidence.json), [shared model cohort](../site/v4-matched-prefix.json), and [live challenge](https://missing-scratch-five.vercel.app/#evidence) | The full Gemini image run and the two-model shared cohort have separate denominators. The challenge uses the exact frozen diagrams. |
| A blocked scene can receive the same wrong answer across trials | [Repeat results](../site/v4-stability.json) and [predeclared plan](V4-STABILITY-PLAN.json) | Three Gemini trials in each mode on nine matched pairs, 18 unique images. With images, one of three blocked scenes was marked visible in every trial. The model gave the same valid answer across all three trials on 13/18 scenes, and correctness changed on 5/18. Full benchmark modes and practice rounds are separate. |
| A candidate geometry-based tier rule was evaluated | [Fixed design](V4-DIFFICULTY-DESIGN.md) and [held-out results](../site/difficulty-holdout-v4.json) | 70 scenes in held-out layout groups. The candidate left the visibility medium tier and obstruction easy tier empty in this split. Repair image accuracy was 6/8, 8/10, and 2/6. These findings do not establish general tier calibration. |
| Human reviewers can read the evidence | [Two-reviewer handoff](TEAM-HANDOFF.md#blind-diagram-review) | Two verified answer-free packet copies are ready. Completed independent reviewer CSVs are pending. |
| The tabletop setup behaves as the geometry predicts | [Capture sheet](opening-pair-captures.csv) and [handoff](TEAM-HANDOFF.md#opening-tabletop-pair) | The four original images, pre-recorded predictions, and observations are pending. |

The [full matrix progress file](../site/model-progress.json) separates completed and partial modes. Legacy rows are validated against the exact manifest, model, mode and ordered case IDs. Newer rows also carry per-input hashes. The progress file reports how many successful replies have those hashes.

In a judge walkthrough, open the [frozen challenge](https://missing-scratch-five.vercel.app/#evidence), ask for both predictions, then show the rays and recorded replies. Open the benchmark for full-run and shared-cohort results. Return to Evidence to inspect the repeats and held-out diagnostic. Add the original tabletop frames once received and verified.

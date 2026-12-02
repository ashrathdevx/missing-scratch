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

## Follow-up on repair scene 0070-0

The exact [frozen PNG](../datasets/v4/images/0070-0.png) decodes to one working repair, **Move obstacle B**. Moving A leaves B on the incoming leg. The successful alternative clears A by about **0.67 scene units** in the generator geometry. Shrinking the decoded boundaries by 3 pixels retains the answer. Expanding the obstacle footprints and mirror span by 3 pixels gives the successful alternative an intersection with A, so neither offered repair clears the ray under that perturbation. The automated layout audit found no clipping or label overlaps in any of the scene's three panels. The root cause of the sensitivity is the small geometric margin. Human readability for this scene remains unmeasured. The frozen files remain unchanged. [Per-case geometry](../site/difficulty-v4.json) · [PNG perturbation audit](../site/pixel-audit.json)

## Repeat-study results

Gemini 3.1 Flash-Lite completed three trials per input mode on the same 18 scenes. With images it scored 11/18, 9/18, and 12/18. Strict pair scores were 3/9 in all three image trials, while correctness on individual scenes changed at least once on 5/18 scenes. Question-only strict pair scores were 1/9, 0/9, and 1/9. The model marked the same [blocked scene](../datasets/v4/images/0019-0.png), `0019-0`, visible in all three image trials. The repeat JSON records the normalized choice per scene and trial. The blocked visibility subset has three unique scenes. These results demonstrate one recurring error in the planned sample.

## Frozen model comparison

The [December 1 checkpoint](../site/model-progress.json) records five complete 200-scene modes. Gemini 3.5 Flash-Lite has a complete image run and one question-only reply. The two models below completed both conditions on the same 100 pairs.

| Model | Image scenes / 200 | Question-only scenes / 200 | Image strict pairs / 100 | Question-only strict pairs / 100 | Blocked targets called visible with images / 34 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gemini 3.1 Flash-Lite | 122 | 89 | 34 | 14 | 14 |
| Groq Qwen 3.8 27B | 84 | 90 | 15 | 13 | 19 |

[Normalized case choices](../site/model-reports.json) · [Matched comparison and layout-group uncertainty](../site/v4-matched-prefix.json)

For the walkthrough, use frozen pair `0001` and reveal both predictions together. The tabletop protocol uses pair `0000`. Its expected outcomes are recorded in advance; the observed outcomes await the original camera frames.

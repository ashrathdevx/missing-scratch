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

## Latest model checkpoint

The November 30 snapshot contains **755 of 1,200** planned replies. Gemini completed both 200-scene modes. Groq completed question only and recorded 155 of 200 image replies. OpenAI recorded zero replies because the configured key returned HTTP 401 with `expired_secret_key`. The most recent Groq run stopped on HTTP 429 with a provider-specified retry delay of 887 seconds. The next run can resume from the validated prefix once quota allows. The connection-reset retry has a regression test.

The two systems share **154 scenes in 77 complete pairs** across both modes. The unmatched Groq reply stays in the checkpoint. With images, Gemini called **10/27** blocked targets visible and Groq Qwen called **15/27** visible. With images, strict pair scores were **24/77** and **13/77**, respectively. Without images, they were **12/77** and **11/77**. The [case-level report](../site/v4-matched-prefix.json) includes reply categories, chance baselines and uncertainty over the 64 layout groups in this cohort. The partial Groq image run is excluded from the full-suite results.

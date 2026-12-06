# Submission evidence and verification

[Play frozen pair 0090](https://missing-scratch-five.vercel.app/#evidence) · [Inspect Benchmark](https://missing-scratch-five.vercel.app/#benchmark) · [Run the offline verifiers](../README.md#verify-and-run)

| Claim | Artifact | Scope |
|---|---|---|
| The frozen inputs can be inspected | [Manifest and PNGs](../datasets/v4/) | 200 scenes, 100 pairs. The manifest fixes each question, ordered options, image hash and answer. |
| The rendered images support the frozen answers | [PNG audit](../site/pixel-audit.json) and [geometry checks](../site/validation-v4.json) | All 200 decoded to the reference answers. A ±3 pixel perturbation flagged scene `0070-0`. Automated decoding and human readability are separate. |
| The release builds reproducibly | [Original rebuild](../site/reproduction.json) and [follow-up rebuild](../site/reproduction-operator.json) | Both records report 200 matching images. A separately attributed teammate run is pending. |
| A model can mark a hidden target visible | [Original three-model audit](../site/v4-evidence.json), [shared model cohort](../site/v4-matched-prefix.json), and [live challenge](https://missing-scratch-five.vercel.app/#evidence) | All four direct API models completed both input modes on the same 100 pairs. The challenge uses the exact frozen diagrams. |
| A blocked scene can receive the same wrong answer across trials | [Repeat results](../site/v4-stability.json) and [predeclared plan](V4-STABILITY-PLAN.json) | Three Gemini trials in each mode on nine matched pairs, 18 unique images. With images, one of three blocked scenes was marked visible in every trial. The model gave the same valid answer across all three trials on 13/18 scenes, and correctness changed on 5/18. Full benchmark modes and practice rounds are separate. |
| A candidate geometry-based tier rule was evaluated | [Fixed design](V4-DIFFICULTY-DESIGN.md) and [held-out results](../site/difficulty-holdout-v4.json) | 70 scenes in held-out layout groups. The candidate left the visibility medium tier and obstruction easy tier empty in this split. Repair image accuracy was 6/8, 8/10, and 2/6. These findings do not establish general tier calibration. |
| One replacement reviewer sheet scored against the frozen sample | [Anonymized review scores](../site/v4-blind-review.json) · [Review interpretation](REVIEW-CLARITY-TRIAGE.md) · [Review protocol](TEAM-HANDOFF.md#blind-diagram-review) | 46/72 correct when exact option text is accepted (21/24 visibility, 12/24 obstruction, 13/24 repair); 12/72 under letter-only scoring. The CSV contains 9 blanks, 2 unmatched answers, 24 explicit ambiguity flags, and 11 nonstandard flag entries. Its comments do not identify specific image features, so no individual diagram change is justified from this sheet alone. Reviewer independence and prior exposure remain unverified. |
| Tabletop replication protocol is ready | [Capture sheet](opening-pair-captures.csv) and [handoff](TEAM-HANDOFF.md#opening-tabletop-pair) | The four original images, pre-recorded predictions, and observations are pending. |

The [original three-model matrix progress file](../site/model-progress.json) separates completed and partial modes. Legacy rows are validated against the exact manifest, model, mode and ordered case IDs. Newer rows also carry per-input hashes. The progress file reports how many successful replies have those hashes.

In a judge walkthrough, open the [frozen challenge](https://missing-scratch-five.vercel.app/#evidence), ask for both predictions, then show the rays and recorded replies. Open the benchmark for full-run and shared-cohort results. Return to Evidence to inspect the repeats and held-out diagnostic. Add the original tabletop frames once received and verified.

## Original replies for inspection

The [question-only reply archive](../site/v4-question-only-replies.json) contains 600 original outputs with their frozen case IDs. Gemini 3.1 Flash-Lite and Gemini 3.5 Flash-Lite contribute 200 each from the official API matrix. GPT-6 Luna contributes 200 from a separate Codex CLI run. The CLI question-only run scored **85/200 scenes** and **12/100 strict pairs**, with **33/200** replies that supplied no valid choice. The [Codex CLI image archive](../site/v4-codex-image-replies.json) adds 200 original answers from the same cases with their frozen PNGs. Luna scored **104/200 scenes** and **29/100 strict pairs** with images. The offline verifier recomputes both CLI summaries and both Gemini text summaries from the published replies and checks the Gemini runs against the official reports. [Methods and limits](../docs/BENCHMARK.md#codex-cli-method)

## Follow-up on repair scene 0070-0

The exact [frozen PNG](../datasets/v4/images/0070-0.png) decodes to one working repair, **Move obstacle B**. Moving A leaves B on the incoming leg. The successful alternative clears A by about **0.67 scene units** in the generator geometry. Shrinking the decoded boundaries by 3 pixels retains the answer. Expanding the obstacle footprints and mirror span by 3 pixels gives the successful alternative an intersection with A, so neither offered repair clears the ray under that perturbation. The automated layout audit found no clipping or label overlaps in any of the scene's three panels. The root cause of the sensitivity is the small geometric margin. Human readability for this scene remains unmeasured. The frozen files remain unchanged. [Per-case geometry](../site/difficulty-v4.json) · [PNG perturbation audit](../site/pixel-audit.json)

## Repeat-study results

Gemini 3.1 Flash-Lite completed three trials per input mode on the same 18 scenes. With images it scored 11/18, 9/18, and 12/18. Strict pair scores were 3/9 in all three image trials, while correctness on individual scenes changed at least once on 5/18 scenes. Question-only strict pair scores were 1/9, 0/9, and 1/9. The model marked the same [blocked scene](../datasets/v4/images/0019-0.png), `0019-0`, visible in all three image trials. The repeat JSON records the normalized choice per scene and trial. The blocked visibility subset has three unique scenes. These results demonstrate one recurring error in the planned sample.

## Claude Haiku extension

Claude Haiku 5.5 completed the same 200 frozen scenes in both modes. It got **33/200 scenes and 1/100 pairs** correct with images and **0/200 scenes and 0/100 pairs** correct question only. A second image trial got **37/200 scenes and 2/100 pairs** correct. The two image trials agreed on a valid choice for **52/200** scenes. Haiku supplied no valid single-letter choice in 132 image replies, all 200 question-only replies, and 130 image-repeat replies. The 600 Haiku benchmark replies bring the direct API total to 1,800, including the repeat. [Original replies and input hashes](../site/v4-claude-replies.json) · [Ten separate Simulator answers](../site/practice-pilot.json)

**Simulator practice.** Haiku scored **4/10 strict**. Its explicit final choices matched **6/10** when longer replies were read separately. Three replies lost strict credit because they included extra text. [Practice breakdown](../docs/BENCHMARK.md#haiku-simulator-practice)

## Frozen model comparison

The [matched comparison](../site/v4-matched-prefix.json) covers 1,600 replies across eight 200-scene runs. The [original three-model checkpoint](../site/model-progress.json) accounts for 1,200 replies, and the first two Haiku modes account for 400 more. The 200 Haiku image-repeat replies and 400 Codex CLI replies are reported separately.

| Model | Image scenes / 200 | Question-only scenes / 200 | Image strict pairs / 100 | Question-only strict pairs / 100 | Blocked targets called visible with images / 34 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Claude Haiku 5.5 | 33 | 0 | 1 | 0 | 19 |
| Gemini 3.1 Flash-Lite | 122 | 89 | 34 | 14 | 14 |
| Gemini 3.5 Flash-Lite | 102 | 51 | 24 | 12 | 19 |
| Groq Qwen 3.8 27B | 84 | 90 | 15 | 13 | 19 |

[Original three-model case choices](../site/model-reports.json) · [Matched comparison and layout-group uncertainty](../site/v4-matched-prefix.json)

For the walkthrough, open the [verified sightline figure](v4-pair-0090-verified.png) for frozen pair `0090` after both predictions. The tabletop protocol uses pair `0000`. Its expected outcomes are recorded in advance; the observed outcomes await the original camera frames.


## Shared visual failure and reply audit

All four direct API image runs marked the same four blocked scenes visible: `0037-0`, `0063-0`, `0083-0`, and `0090-0`. PNG decoding and both exact geometry methods confirmed the outcomes. In pair `0090`, only carton A moves. It blocks the camera-to-mirror leg in the first scene, then clears the reflected path in the second. All four API models supplied valid choices in both scenes and none earned pair credit. [Verified ray figure](v4-pair-0090-verified.png) · [Prediction-first walkthrough](https://missing-scratch-five.vercel.app/#evidence)

The [reply audit](../site/v4-reply-audit.json) shows strict scores, coverage, conditional accuracy inputs, and separate response categories. A diagnostic text rule identifies explicit requests for visual context in all 200 Haiku question-only replies. The frozen parser still awards zero strict credit and valid-choice accuracy is undefined. Transport events are counted only from available retry and stop logs. No diagnostic model rerun was needed to verify these published observations.

The first submitted CSV matched the regenerated seed-73 packet and the original review copies. All 72 case IDs, prompts, ordered choices and packet image bytes were checked against frozen V4. The reported review conditions are based on the team’s description. The second sheet, original tabletop frames and a separately attributed teammate rebuild are still pending. [Review handoff](TEAM-HANDOFF.md) · [Tabletop setup and capture card](CAPTURE.md)

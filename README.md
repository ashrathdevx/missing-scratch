# Missing Scratch

**Can an AI tell whether a camera can see a scratch inspection point through a mirror?**

A camera can show a metal bracket while missing the point that needs a scratch check. Missing Scratch generates controlled inspection diagrams, computes the reflected sightline, and measures when vision models claim that a hidden point is visible.

[**Take the two-scene challenge**](https://missing-scratch-five.vercel.app/#evidence) · [Benchmark](https://missing-scratch-five.vercel.app/#benchmark) · [Generate a fresh pair](https://missing-scratch-five.vercel.app/#live) · [Verify the evidence locally](#verify-and-run)

**200 frozen diagrams · 100 matched pairs · 1,800 direct API replies · 400 separate Codex CLI replies**

## The result in one pair

In frozen pair `0090`, moving carton A changes the correct answer from **Blocked** to **Visible**. In the blocked scene, carton A stops the ray before it reaches the mirror. All four direct API models answered **Visible** for that blocked scene.

![Verified rays for pair 0090. Carton A stops the incoming ray in Scene A. The reflected ray reaches the target in Scene B.](evidence/v4-pair-0090-verified.png)

A technician who accepts that answer could skip the marked inspection point. The live challenge reveals the rays and recorded replies after both predictions. [Try the challenge](https://missing-scratch-five.vercel.app/#evidence) · [Blocked diagram](datasets/v4/images/0090-0.png) · [Clear diagram](datasets/v4/images/0090-1.png) · [PNG audit](site/pixel-audit.json)

All four API models called the same **four of 34 blocked scenes** visible. The PNG decoder and both geometry checks confirmed their reference labels. [0037-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0037-0) · [0063-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0063-0) · [0083-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0083-0) · [0090-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0090-0)

Across all **34 visibility pairs**, Gemini 3.1 Flash-Lite with images got both scenes right on **7/34**. It reversed the two answers on 7 pairs, called both scenes blocked on 13, and called both visible on 7. That accounts for all 68 scenes and shows how 34/68 correct individual answers translate into just 7 completely correct pairs. [All 34 pair IDs and recorded choices](site/v4-inspection-audit.json)

## What the models got wrong

All four API models answered the same 200 questions in both modes. A strict pair earns credit when both answers are correct.

| Direct API model | Scenes correct with image | Scenes correct question only | Strict pairs with image | Strict pairs question only | Blocked called visible with image | Valid choices on blocked scenes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gemini 3.1 Flash-Lite | 122/200 | 89/200 | 34/100 | 14/100 | 14/34 | 34/34 |
| Gemini 3.5 Flash-Lite | 102/200 | 51/200 | 24/100 | 12/100 | 19/34 | 23/34 |
| Groq · Qwen 3.8 27B | 84/200 | 90/200 | 15/100 | 13/100 | 19/34 | 34/34 |
| Claude Haiku 5.5 | 33/200 | 0/200 | 1/100 | 0/100 | 19/34 | 29/34 |

- **The image helped both Gemini models on strict pairs.** Gemini 3.1 gained 20 fully correct pairs and Gemini 3.5 gained 12. Qwen gained two. Its layout-group interval includes zero.
- **False visibility persisted with images.** Each of the three original API models called at least 14 of the same 34 blocked targets visible. On a separate 18-scene repeat study, Gemini 3.1 called the same blocked scene, `0019-0`, visible in all three image trials.
- **Strict response format affected the question-only scores.** Gemini 3.5 returned 96 replies without a valid option. A format failure earns zero under the frozen rule, so the score measures success at producing a correct, usable answer.

[Case choices and matched uncertainty](site/v4-matched-prefix.json) · [Failure counts and chance baselines](site/v4-evidence.json) · [Repeat trials](site/v4-stability.json) · [Reply and coverage audit](site/v4-reply-audit.json)

### Haiku repeat and Simulator

The official direct API evidence includes 1,600 matched replies and a 200-reply Haiku image repeat. Haiku scored **37/200 scenes and 2/100 pairs** on that second trial and gave the same valid answer in both image trials on **52/200** scenes. Under the frozen single-letter scoring rule, all 200 Haiku question-only replies and 132 of 200 first-trial image replies supplied no valid choice. All 200 question-only replies explicitly requested visual context under the separate reply audit. Those replies earn zero on the strict score, with N/A for accuracy among valid choices. Each of the ten Simulator cases has recorded image replies from Gemini, Groq, Haiku, and Luna via Codex CLI. Those replies form a separate practice set. [Compare the frozen answers in Lab](https://missing-scratch-five.vercel.app/#lab) [Haiku’s original replies](site/v4-claude-replies.json) · [Simulator records](site/practice-pilot.json)

### Separate Codex CLI evaluation

GPT-6 Luna ran through Codex CLI on the same 200 questions in each mode. With images it got **104/200 scenes** and **29/100 strict pairs** correct. The question-only run got **85/200 scenes** and **12/100 strict pairs** correct, with **33 replies** that supplied no valid option. Both CLI runs are reported separately from the direct API benchmark. Evidence lets you inspect a case in either mode.

[Question-only reply archive](site/v4-question-only-replies.json) · [Luna image replies and scores](site/v4-codex-image-replies.json) · [Codex CLI method](docs/BENCHMARK.md#codex-cli-method)

## How the factory works

1. **Generate.** A seeded generator builds layouts for visibility, first obstruction, and repair. Each pair makes one controlled layout change that flips the answer.
2. **Verify.** Two exact-arithmetic geometry methods check the reference labels. A separate PNG decoder reconstructs the diagrams and recovers all 200 answers.
3. **Evaluate.** The runner sends the frozen inputs, verifies each checkpoint against its case order and digest, then grades scene and strict pair accuracy.
4. **Expose the proof.** The judge demo reveals the computed ray after prediction. The public evidence includes the manifest, PNGs, case-level choices, original question-only replies, and runnable score verification.

[Generator](scratch/build.py) · [Geometry](scratch/geometry.py) · [PNG audit](site/pixel-audit.json) · [Release manifest](datasets/v4/cases.json) · [Live API](https://missing-scratch-five.vercel.app/docs)

### Can the PNG verifier catch a planted error?

We took both members of the lowest-numbered pair in each of nine task and difficulty combinations. The verifier accepted all **18/18 clean controls**. We flipped six visibility keys, exchanged the printed obstacle letters in six diagrams, and exchanged the two repair views beneath their original captions in six diagrams. For **6/6 cases in each group**, the pixel verifier recovered the specific conflicting answer we predicted. The wrong-key controls used identical image bytes. The two visual edits were tested directly in memory after the original PNG hash was checked. This audit covers these three error types on this sample. [Per-case inputs, expected answers and rejection reasons](site/v4-inspection-audit.json)

With the repository dependencies installed, run `python -m scratch.inspection_audit` to reproduce the pair counts and fault report offline.

## What is established and what is pending

| Established | Pending |
| --- | --- |
| The frozen manifest and **200 images** matched a clean Linux ARM64 rebuild. | A separately attributed teammate rebuild. |
| The PNG audit recovered **200/200** labels. A boundary perturbation flagged repair case `0070-0`. | Two independent submissions on the 72-case blind packet. |
| The model comparison measures errors on the same synthetic optical inputs. | Original blocked and clear mirror-view frames and observations from a tabletop replication. |
| A 70-scene held-out diagnostic exposed overlapping candidate difficulty tiers. | Human difficulty calibration and a separately frozen revision if the data supports it. |

The benchmark models planar single-mirror geometry with opaque obstacle footprints. The reported error rates describe these synthetic inspection decisions. [Submission evidence and limitations](evidence/SUBMISSION-EVIDENCE.md) · [Team validation handoff](evidence/TEAM-HANDOFF.md)

## Verify and run

Verify the frozen release and re-score its public results with Python 3.12+ from the repository root. Both checks run without provider credentials.

```sh
git clone https://github.com/ashrathdevx/missing-scratch.git
cd missing-scratch
python3 -m scratch.verify_release
python3 -m scratch.verify_public_evidence
```

Run the complete local app with Docker Compose, then open [localhost:8000](http://127.0.0.1:8000/).

```sh
docker compose up --build
```

For a static preview, install `requirements.txt`, run `python -m scratch.vercel_build`, and serve `dist` on localhost. The same build path overlays the exact frozen release used in production. Provider calls use separate, optional configuration. [Rebuild guide](site/rebuild-guide.md) · [Provider setup](docs/API-SETUP.md) · [Deployment](docs/VERCEL.md)

## Repository map

| Path | Contents |
| --- | --- |
| [`datasets/v4/`](datasets/v4/) | Frozen manifest, PNGs, and reveal traces |
| [`scratch/`](scratch/) | Generator, solvers, evaluator, and validation tools |
| [`site/`](site/) | Judge challenge, Simulator, Benchmark, Evidence, and downloadable results |
| [`backend/`](backend/) | Live generation and prediction-locking API |
| [`evidence/`](evidence/) | Study designs, validation protocols, and source records |
| [`.github/workflows/`](.github/workflows/) | Automated release, evidence, and test checks |

Model marks are from [Lobe Icons](https://github.com/lobehub/lobe-icons).

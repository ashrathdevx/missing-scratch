# Missing Scratch

**Can an AI tell when a mirror hides the exact spot a factory needs to inspect?**

A camera can show a metal bracket while missing the point that needs a scratch check. Missing Scratch generates controlled inspection diagrams, computes the reflected sightline, and measures when vision models claim that a hidden point is visible.

[**Take the two-scene challenge**](https://missing-scratch-five.vercel.app/#evidence) · [Benchmark](https://missing-scratch-five.vercel.app/#benchmark) · [Generate a fresh pair](https://missing-scratch-five.vercel.app/#live) · [Verify the evidence locally](#verify-and-run)

**200 frozen diagrams · 100 matched pairs · 3 inspection decisions · 200 answers recovered from the PNGs**

## The result in one pair

Move one carton. Keep the camera, mirror, target, and second carton fixed. The correct answer flips. Gemini 3.1 Flash-Lite answered **Visible** on both images.

| Scene A · `0001-0` | Scene B · `0001-1` |
| --- | --- |
| ![Frozen scene 0001-0 with the carton in its original position](datasets/v4/images/0001-0.png) | ![Frozen scene 0001-1 with the carton moved](datasets/v4/images/0001-1.png) |
| Verified answer **Blocked** · Gemini answer **Visible** | Verified answer **Visible** · Gemini answer **Visible** |

These are the original model inputs. In a workcell, a false **Visible** answer could let a required inspection point go unchecked. The challenge lets a judge commit both predictions before seeing the rays and recorded replies.

## What the benchmark measures

| Evidence | Result | Inspect |
| --- | --- | --- |
| **Full frozen Gemini run** | With images, **122/200 scenes** and **34/100 strict pairs** correct. Question only, **89/200 scenes** and **14/100 strict pairs**. | [Full-mode scores and case choices](site/model-reports.json) |
| **False visibility** | With images, Gemini called **14/34 blocked targets visible** in its full run. | [Error counts and baselines](site/v4-evidence.json) |
| **Three-model comparison** | On the same **100 pairs**, strict pair scores with images and question only were **34/100 and 14/100** for Gemini 3.1 Flash-Lite, **24/100 and 12/100** for Gemini 3.5 Flash-Lite, and **15/100 and 13/100** for Groq Qwen. | [Matched comparison](site/v4-matched-prefix.json) |
| **Repeat study** | Gemini completed three trials per input mode on **18 unique scenes**. The same blocked scene, `0019-0`, was marked visible in every image trial. | [Trial choices and scores](site/v4-stability.json) |
| **Coverage of the planned matrix** | **1,200 replies** across three models and two input modes, with **200 frozen scenes** per run. Pilots and the ten Simulator cases have separate records. | [Checkpoint status](site/model-progress.json) |

Strict pair credit requires both answers to be correct. Question-only runs use the same wording and choice order as image runs. Incorrect valid answers, blanks, image requests, and other invalid replies remain distinguishable in the diagnostic reports. [Benchmark methods](docs/BENCHMARK.md)

## How the factory works

1. **Generate.** A seeded generator builds layouts for visibility, first obstruction, and repair. Each pair makes one controlled layout change that flips the answer.
2. **Verify.** Two exact-arithmetic geometry methods check the reference labels. A separate PNG decoder reconstructs the diagrams and recovers all 200 answers.
3. **Evaluate.** The runner sends the frozen inputs, verifies each checkpoint against its case order and digest, then grades scene and strict pair accuracy.
4. **Expose the proof.** The judge demo reveals the computed ray after prediction. The public evidence includes the manifest, PNGs, normalized case-level choices, and reproducible scores.

[Generator](scratch/build.py) · [Geometry](scratch/geometry.py) · [PNG audit](site/pixel-audit.json) · [Release manifest](datasets/v4/cases.json) · [Live API](https://missing-scratch-five.vercel.app/docs)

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

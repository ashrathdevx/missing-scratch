# Missing Scratch

**Can a vision model infer an idealized 2D reflected path to a marked inspection point?**

Missing Scratch generates paired diagrams with a point camera, a finite horizontal mirror, a point target, and opaque obstacle footprints. It tests geometric path visibility. V4 does not model camera orientation, lens field of view, calibration, glare, or real scratch detection; its answers are not a claim about a calibrated camera’s full image.

[**Play the two-scene challenge**](https://missing-scratch-five.vercel.app/#evidence) · [Benchmark](https://missing-scratch-five.vercel.app/#benchmark) · [Generate a fresh pair](https://missing-scratch-five.vercel.app/#live) · [Reproduce locally](#verify-and-run)

**200 frozen scenes · 100 matched pairs · 3 inspection tasks · 4 matched API models**

## The result in one pair

In frozen pair `0090`, only carton A moves. It stops the incoming ray in Scene A. The reflected ray reaches the target in Scene B. All four direct API models marked the blocked scene **Visible**.

[![Verified rays for pair 0090. Carton A blocks Scene A before the mirror. In Scene B, the reflected ray reaches the target.](evidence/v4-pair-0090-verified.png)](https://missing-scratch-five.vercel.app/#evidence)

The live challenge asks for both predictions, then reveals the rays and recorded model replies. Across the benchmark, the four API models marked the same **4 of 34 blocked visibility scenes** visible. A technician who accepts the false visibility claim could leave the marked point unchecked. [0037-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0037-0) · [0063-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0063-0) · [0083-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0083-0) · [0090-0](https://missing-scratch-five.vercel.app/#lab/benchmark/0090-0)

## What the models got wrong

Each direct API model completed the same 200 scenes in both input modes. A strict pair earns credit when both scene answers are correct.

| Direct API model | Correct scenes, image | Correct scenes, question only | Strict pairs, image | Strict pairs, question only | Blocked called visible, image | Valid choices on blocked scenes, image |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Claude Haiku 5.5 | 33/200 | 0/200 | 1/100 | 0/100 | 19/34 | 29/34 |
| Gemini 3.5 Flash-Lite | 102/200 | 51/200 | 24/100 | 12/100 | 19/34 | 23/34 |
| Groq Qwen 3.8 27B | 84/200 | 90/200 | 15/100 | 13/100 | 19/34 | 34/34 |
| Gemini 3.1 Flash-Lite | 122/200 | 89/200 | 34/100 | 14/100 | 14/34 | 34/34 |

- **Pair scoring exposes a failure hidden by single-scene accuracy.** Gemini 3.1 with images got both answers right on **7/34** visibility pairs, even though it scored **34/68** on the individual scenes. [All visibility pair outcomes](site/v4-inspection-audit.json)
- **Images improved strict pair scores for both Gemini models.** Gemini 3.1 gained 20 fully correct pairs and Gemini 3.5 gained 12. Qwen gained two, and its layout-group interval includes zero. [Matched comparison](site/v4-matched-prefix.json)
- **Output coverage changes how to read the score.** All 200 question-only Haiku replies requested visual context and supplied zero valid choices. Accuracy among valid choices is undefined for that run. [Coverage audit](site/v4-reply-audit.json) · [Original Haiku replies](site/v4-claude-replies.json)

The direct API evidence contains **1,600 matched replies** plus a **200-reply Haiku image repeat**. The **400 GPT-6 Luna replies via Codex CLI** and ten Simulator practice cases have separate reports. [Scoring and run definitions](docs/BENCHMARK.md) · [Submission evidence](evidence/SUBMISSION-EVIDENCE.md)

**Simulator practice.** Haiku scored **4/10 strict**. Its explicit final choices matched **6/10** when longer replies were read separately. Three replies lost strict credit because they included extra text. [Practice breakdown](docs/BENCHMARK.md#haiku-simulator-practice)

## How the factory works

| Step | What you can inspect |
| --- | --- |
| **Generate** | A seeded generator creates 68 visibility, 66 obstruction, and 66 repair scenes. Each matched pair changes the correct answer. [Generator](scratch/build.py) · [Release manifest](datasets/v4/cases.json) |
| **Verify** | Two geometry methods check reference labels. A separate PNG decoder recovered **200/200** answers. It also recovered the expected conflicting answer on **18/18** planted mistakes across wrong keys, swapped obstacle labels, and swapped repair panels. [Geometry](scratch/geometry.py) · [PNG audit](site/pixel-audit.json) · [Planted-error audit](site/v4-inspection-audit.json) |
| **Evaluate** | The same question and options are used with and without the PNG. The runner binds the results to the frozen manifest and validates checkpoint order. [Benchmark method](docs/BENCHMARK.md) · [Evaluation runbook](evidence/RUNBOOK.md) |
| **Replay** | The judge demo shows the verified sightline and recorded choices after both predictions. Live Inspection generates fresh practice tasks. [Judge walkthrough](evidence/DEMO.md) · [Live API](docs/LIVE-BACKEND.md) |

## Verify and run

Run one credential-free check from the repository root:

```sh
git clone https://github.com/ashrathdevx/missing-scratch.git
cd missing-scratch
python3 -m scratch.verify_submission
```

This rechecks the frozen manifest and image hashes, then recomputes published scene and strict-pair scores, model failure counts, repeats, and archived replies without provider calls. Add `--rebuild` to regenerate all 200 diagrams from the pinned source commit with a no-cache Linux ARM64 Docker build before replaying the saved scores. The rebuild does not call models.

Start the complete app with Docker Compose at [localhost:8000](http://127.0.0.1:8000/).

```sh
docker compose up --build
```

For a static preview, install `requirements.txt`, run `python -m scratch.vercel_build`, then serve `dist` with `python -m http.server 8000 --directory dist`. Live task generation needs the integrated backend. [Byte-for-byte rebuild](site/rebuild-guide.md) · [Provider setup](docs/API-SETUP.md) · [Deployment](docs/VERCEL.md)

## Evidence and limits

V4 is an idealized 2D path benchmark: its camera and target are points, the mirror is a finite horizontal segment, and obstacles are opaque rectangles. It does not model camera orientation or lens field of view, calibration, glare, or scratch detection. Repair scene `0070-0` is sensitive to a three-pixel boundary expansion. A held-out study found overlapping difficulty tiers. One reviewer scored **46/72** when exact option text was accepted and **12/72** under the letter-only rule; the sheet also had 9 blanks, 2 unmatched answers, 24 explicit ambiguity flags, and 11 nonstandard flag entries. The review utility accepts a single CSV, keeps answer format counts separate, and does not infer the meaning of notes or nonstandard ambiguity flags. The Benchmark page links representative wrong inputs for visibility, obstruction, and repair. The comments do not identify specific diagram features to change, so V4 images and scores remain frozen pending case-specific evidence. Reviewer independence and prior exposure remain unverified. [Review interpretation](evidence/REVIEW-CLARITY-TRIAGE.md) · [Anonymized review scores](site/v4-blind-review.json) · [Evidence and limitations](evidence/SUBMISSION-EVIDENCE.md)

## Repository guide

| Looking for | Start here |
| --- | --- |
| Product and judge journey | [Product requirements](docs/PRD.md) · [90-second demo](evidence/DEMO.md) |
| Code and architecture | [Technical requirements](docs/TRD.md) · [Generator and evaluator](scratch/) · [Live backend](backend/) · [Browser app](site/) |
| Exact outputs and scoring | [Frozen dataset](datasets/v4/) · [Benchmark methods](docs/BENCHMARK.md) · [Evidence index](evidence/SUBMISSION-EVIDENCE.md) |
| Release and verification | [Release process](docs/SDLC.md) · [Automated checks](.github/workflows/) · [Deployment](docs/VERCEL.md) |

Model marks are from [Lobe Icons](https://github.com/lobehub/lobe-icons).

### Equal-distance carton diagnostic

[Inspect the 12 frozen layouts and scoring instructions](datasets/carton-triplets/README.md). Each layout includes an answer-changing move and an equally large answer-preserving move. Model runs are pending.

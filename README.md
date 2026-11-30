# The Missing Scratch

**A reproducible visual reasoning benchmark for camera inspection coverage.**

A camera can see a mirror and still miss the target. Predict what the camera can see, reveal the reflected ray, and compare your decision with recorded model answers on the same diagrams.

**200 frozen scenes · 100 matched pairs · 3 inspection tasks · 2 geometry methods**

[Take the two-scene challenge](https://missing-scratch-five.vercel.app/#evidence) · [Browse practice cases](https://missing-scratch-five.vercel.app/#simulator) · [Live Inspection](https://missing-scratch-five.vercel.app/#live) · [Benchmark](https://missing-scratch-five.vercel.app/#benchmark) · [Evidence](https://missing-scratch-five.vercel.app/#evidence) · [API](https://missing-scratch-five.vercel.app/docs)

## Problem statement

The benchmark tests three decisions: whether a target is visible in a mirror, which obstacle blocks the reflected sightline first, and which proposed repair restores coverage. Each matched pair changes one part of the layout and flips the correct answer. Both scenes must be answered correctly to earn pair credit.

| 0000-0 · Obstacle in the ray path | 0000-1 · Obstacle moved clear |
| --- | --- |
| ![Frozen benchmark image 0000-0](datasets/v4/images/0000-0.png) | ![Frozen benchmark image 0000-1](datasets/v4/images/0000-1.png) |
| **Blocked** | **Visible** |

The camera, target, and mirror stay fixed. These PNGs are the exact inputs for the opening vision pilot.

## Judge walkthrough

1. **Predict.** [Decide whether the camera sees the target](https://missing-scratch-five.vercel.app/#evidence) in two exact frozen diagrams. Both predictions unlock the verified rays and both recorded image replies.
2. **Compare.** [Review the shared checkpoint cohort](https://missing-scratch-five.vercel.app/#benchmark). The comparison shows how often each model called a blocked target visible on the same frozen scenes. Read the [case-level comparison](site/v4-matched-prefix.json).
3. **Generate.** Open [Live Inspection](https://missing-scratch-five.vercel.app/#live) for a fresh case, the [Simulator](https://missing-scratch-five.vercel.app/#simulator) for ten practice cases, or the [setup builder](https://missing-scratch-five.vercel.app/#simulator/sandbox) to verify a repair.

The public prediction flow requires no model API key. Live-generated tasks and browser layouts have their own results. The frozen benchmark uses the checked-in V4 release.

## How the pipeline works

| Stage | Implementation | Output |
| --- | --- | --- |
| Generate | [Seeded factory](scratch/build.py), seed 42 and 100 pairs | Top-down PNGs, questions, ordered options, and reference labels |
| Verify geometry | [Exact-fraction solvers](scratch/geometry.py) | Virtual-target and equal-slope calculations with separate occlusion checks |
| Freeze and check | [Release verifier](scratch/verify_release.py) | Hash and pair checks linked to the frozen release record |
| Evaluate | [Model runner](scratch/evaluate.py) | Per-case responses with matching prompts in vision and question-only modes, plus restart from a saved successful prefix |
| Score and publish | [Report exporter](scratch/publish_reports.py) | Scene accuracy, task and difficulty counts, strict pair accuracy, and paired failures for complete runs |
| Serve and reveal | [Integrated app](integrated_app.py) | Static playground and same-origin API, with both server-side predictions required before a paired reveal |

The frozen optical model uses one finite horizontal mirror, a point camera and target, and opaque rectangular obstacles in a plane. The orbit view illustrates that plan geometry. Difficulty labels are generator settings pending calibration with model and human results.

## Reported artifacts

| Artifact | Measured status |
| --- | --- |
| [V4 manifest](datasets/v4/cases.json), [PNGs](datasets/v4/images), [reveal traces](datasets/v4/replay.json) | 200 scenes across 100 pairs. 68 visibility, 66 obstruction, and 66 repair. |
| [Clean rebuild record](site/reproduction.json) | Frozen manifest and 200 PNGs matched on Linux ARM64 at the recorded commit. A teammate rerun remains pending. |
| [Shortcut audit](datasets/v4/validity-audit.json) | On held-out layouts, tested visibility position rules scored 34/68. Camera side scored 38/66 for obstruction and 36/66 for repair. |
| [Opening pilot replies](site/lab-pilot.json) and [case study](evidence/PILOT-FINDING.md) | Two models on the same opening pair in both input modes. The log also includes a separate GPT obstruction pair. |
| [Full-mode results](site/model-reports.json) and [checkpoint progress](site/model-progress.json) | The progress file records successful replies by model and mode. Full-mode scores require all 200 scenes. |
| [Shared-pair comparison](site/v4-matched-prefix.json) | Gemini and Groq are compared on complete pairs shared by both modes. The download includes case IDs, normalized choices, and reply categories. |
| [Rendered PNG audit](site/pixel-audit.json) | All 200 answers recovered. The boundary sensitivity check flagged case 0070-0. |
| [Blind review runbook](evidence/RUNBOOK.md#collect-the-evidence) | 72-case packet checked against the frozen inputs. Independent agreement pending. |
| [Camera capture protocol](evidence/DEMO.md#physical-camera-pair) | Planned tabletop check. Matching physical frames pending. |

## Pilot results

Both models answered the same opening pair with and without the PNGs. GPT-6 Luna ran through Codex CLI.

| Model | With image | Question only | Strict pair with image | Strict pair with question only |
| --- | ---: | ---: | ---: | ---: |
| GPT-6 Luna (`gpt-6-luna`) | 2/2 | 1/2 | 1/1 | 0/1 |
| Gemini 3 Flash Preview (`gemini-3-flash-preview`) | 1/2 | 0/2 | 0/1 | 0/1 |

Gemini answered **Blocked** for both scenes. Its miss on the clear scene could prompt an unnecessary repeat inspection. The result describes this pair.

## Run and reproduce locally

Requires Git, Python 3.12 or newer for the release commands, and Docker with Compose for the full app.

```sh
git clone https://github.com/ashrathdevx/missing-scratch.git
cd missing-scratch
python3 -m scratch.verify_release
docker compose up --build
```

Open the [local app](http://127.0.0.1:8000/) or [local API docs](http://127.0.0.1:8000/docs). Compose stores live tasks and locked predictions in the local SQLite volume.

To reproduce the release from a clean Git snapshot, build the generator on the original Linux ARM64 platform and compare its fresh output byte for byte. This command records the commit, platform, manifest hash, and image count:

```sh
python3 -m scratch.reproduce datasets/v4 --revision ab5b79ddd6345f803efb6636110e6a5c93bdc0e0 --platform linux/arm64
```

For local generator development, install `requirements.txt` in a virtual environment and run `make test` and `make build`. Use [the API setup guide](docs/API-SETUP.md) for optional provider configuration.

## Stack and repository map

| Layer | Stack | Where to look |
| --- | --- | --- |
| Playground and builder | HTML, CSS, JavaScript, Canvas | [site/](site/) |
| Frozen dataset and tooling | Python, Pillow, exact rational arithmetic | [datasets/v4/](datasets/v4/), [scratch/](scratch/) |
| Live API | Python 3.12, FastAPI, Starlette, Pydantic, Uvicorn | [backend/](backend/), [integrated_app.py](integrated_app.py) |
| Live persistence | SQLite under Compose, Neon PostgreSQL on Vercel | [storage adapter](backend/db/store.py), [deployment guide](docs/VERCEL.md) |
| Packaging and CI | Docker Compose, Go offline server target, GitHub Actions, pip-audit, Trivy | [Dockerfile](Dockerfile), [workflows](.github/workflows/) |
| Research protocol and design | Review, scoring, deployment, and maintenance docs | [evidence/](evidence/), [docs/](docs/) |

[Technical design](docs/TRD.md) · [Product requirements](docs/PRD.md) · [Development lifecycle](docs/SDLC.md) · [Evidence runbook](evidence/RUNBOOK.md) · [Track 2 judging checklist](evidence/JUDGING.md) · [Submission evidence](evidence/SUBMISSION-EVIDENCE.md) · [Competitive review and submission plan](evidence/COMPETITIVE-REVIEW.md)

Keep provider credentials, coordinator keys, and raw reviewer submissions in private storage. Model icons are from [Lobe Icons](https://github.com/lobehub/lobe-icons).

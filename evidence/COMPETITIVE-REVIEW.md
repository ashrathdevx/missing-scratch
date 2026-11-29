# Innodata Track 2 submission review

Reviewed November 29, 2026. The Innodata/Hack2Skill India Track 2 criteria govern this submission. Related entries and winner projects below are a focused public sample. SIH 2025 ran across 60 centres and 271 problem statements, and there is no single comparable international hackathon field. The available Beat the AI repository documents the demo and methodology. A public award record establishing its 2025 placement was unavailable.

## Public references and decisions

| Reference | What the public evidence shows | Decision for Missing Scratch |
|---|---|---|
| [Innodata India Track 2 brief](https://hack2skill.com/event/innodata/?sectionid=6aee18049be15aea6703ac81) | A reusable visual task factory, trustworthy answers, visual variation, model findings, and a scored demo. | Start at a scored mirror-inspection decision. Keep the generated task family narrow and use the other pages to show how the factory scales. |
| [NavProbe](https://github.com/AkankshaParija/navprobe) | Six navigation task families, four map sizes, style twins, geometry decoded from the image, mutation tests, and a 60-task human audit. It reports 95% for one human, 54% for its best tested model, and at most 21% strict-pair success among its tested models. | Missing Scratch has three distinct decisions, a V4 raster audit, and an interactive optical explanation. NavProbe has stronger public human and model breadth. Publish score and chance on identical pairs now. Close the remaining gap with two blind reviewers. Assess graphical variants in a new frozen release. |
| [Beat the AI](https://github.com/alex-epstein/innodata-hack) | The player answers from a flat map and watches the verified route on 3D terrain. The team reports model trials by template and release, hand-checks the reported tasks, and ties the demo to the same results used in its report. | Lead with the exact frozen diagrams and reveal the ray after both predictions. Move the main result above the pilot tables. Retain the industrial identity and use the recorded model replies in the reveal. |
| [Visual Task Factory](https://github.com/devtcu/Visual-Task-Factory) | A dashboard connects task browsing, fresh generation, and model tests. Its public repository includes multiple candidate pipelines and a brain-network task family with 105 cases and pilot evidence. | Keep the independent paths for a judge, a technician, and a reproducer. Use the existing Live Inspection route to demonstrate variation instead of adding unrelated task families. |
| [SIH 2025 Vision Craft](https://kjssc.somaiya.edu.in/en/view-announcement/1043/) and [INNOVIT1856](https://sairam.edu.in/first-prize-at-the-smart-india-hackathon-2025-software-edition-all-india-level/) | Institutions report winners for distinct problem statements. The [official SIH guidance](https://sih.gov.in/letters/Guidelines-College-SPOC.pdf) values clarity, practicability, impact, and user experience. [PIB documents the scale of SIH 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2201244&lang=2&reg=48). | Describe the operator, decision, and cost of false coverage in one story. A tabletop check is the feasibility demonstration. Field performance requires a separate inspection study. |
| [NASA Space Apps 2025 global winners](https://www.nasa.gov/learning-resources/stem-engagement-at-nasa/nasa-announces-2025-international-space-apps-challenge-global-winners/) | SkySense puts earth observation data into a concrete decision about when to schedule an activity. SpaceGenes+ gives researchers an interactive route into its scientific evidence. | Connect each optical finding to an operator decision and let judges get to the frozen input and supporting data from the result. |
| [Imagine Cup 2025 Argus](https://techcommunity.microsoft.com/blog/StudentDeveloperBlog/announcing-the-2025-imagine-cup-world-champion/4414342) and [2026 CopyFlag](https://news.microsoft.com/signal/articles/imagine-cup-2026-student-ai-competition/) | Argus demonstrates a specific assistive workflow with a wearable prototype. CopyFlag addresses a specific creator problem. | The pitch needs one operator, one inspection point, and one decision first. The benchmark methods and model scope come immediately after the reveal. |

The public percentages describe different datasets, model populations, and sampling methods. Compare the strength of the evidence directly. A cross-project accuracy ranking would require shared evaluation inputs.

## Implemented in this pass

1. The Overview and header open the audited two-scene challenge directly. The verified ray and both recorded image replies appear after two predictions. The Groq reply “A.” remains invalid under the frozen one-letter scoring rule.
2. Benchmark opens with the same 102 frozen scenes for Gemini and Groq in both modes. The shortest mode contains 103 ordered replies. Case `0051-0` is excluded because `0051-1` has no Groq image reply in the snapshot. The report includes the exact case list, normalized choices, reply categories, run hashes, chance baselines, and layout-group intervals.
3. With images, Gemini marked 7/18 blocked targets visible and Groq Qwen marked 8/18 visible on those same blocked scenes. On all 51 shared pairs, both answers were correct for Gemini on 16 and Groq Qwen on 8. This is a descriptive checkpoint cohort. The full 200-scene Gemini run recorded 14/34 false-visible decisions.
4. The frozen V4 inputs and scores from full modes stay as published. The checkpoint status records 703/1,200 successful replies. The [matched report](../site/v4-matched-prefix.json) and [exporter](../scratch/matched_prefix.py) let reviewers inspect the comparison and rerun it given the validated checkpoints.

To regenerate the report from the original checkpoints, run:

```sh
python3 -m scratch.matched_prefix \
  runs/official-v4/gemini-vision.jsonl runs/official-v4/gemini-question-only.jsonl \
  runs/official-v4/groq-vision.jsonl runs/official-v4/groq-question-only.jsonl
```

The published JSON contains checkpoint digests and normalized choices for independent rescoring. The original provider logs are kept in the local checkpoints.

## Remaining evidence, in order

| Priority | Owner | Acceptance evidence |
|---|---|---|
| Blind human readability | Two reviewers and the team coordinator | Two independent answer sheets from the exact 72-case packet. Publish pre-adjudication agreement and accuracy by task, ambiguity notes, and any adjudication. See [runbook](RUNBOOK.md#collect-the-evidence). |
| Physical setup | A teammate with a phone, mirror, target and carton | Overhead photos, both original mirror-view frames and predictions recorded before moving the carton. Include any disagreement with the simulated result. See [capture protocol](CAPTURE.md). |
| End-to-end rebuild | A teammate using a separate clean checkout | Supply an independent rebuild record with exact commit, manifest digest, environment, commands and 200 PNG comparisons. See [judge checklist](JUDGING.md). |
| Model breadth and stability | Benchmark operator and provider account owners | Complete the remaining Groq vision replies when its quota permits. Supply a working third provider for both modes. Finish the preregistered repeat study and separate invalid responses from wrong valid choices. |
| Difficulty and rendering generalization | Benchmark owner after blind review | Measure variation within each task. Check print or alternative rendering in a separately frozen release after pilot review. Keep the V4 manifest immutable. |

## Demo sequence

Open the two-scene challenge. Ask the judge to decide whether the marked spot is visible in both diagrams. Reveal the rays and recorded reply, then show the two-model false-coverage counts. Finish at Evidence with the exact inputs, geometry and PNG checks, and the status of the independent and physical checks.

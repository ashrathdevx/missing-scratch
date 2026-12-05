# Innodata Track 2 submission review

Updated December 5, 2026. The official Innodata India Track 2 brief sets the submission criteria. The references below supplied presentation patterns and technical comparisons for the documentation pass.

## Public references and decisions

| Reference | What the public evidence shows | Decision for Missing Scratch |
|---|---|---|
| [Innodata India Track 2 brief](https://hack2skill.com/event/innodata/?sectionid=6aee108b9be15aea67016065) | A reusable visual task factory, trustworthy answers, visual variation, model findings, and a scored demo. | Start at a scored mirror-inspection decision. Keep the generated task family narrow and use the other pages to show how the factory scales. |
| [NavProbe](https://github.com/AkankshaParija/navprobe) | Six navigation task families, four map sizes, style twins, geometry decoded from the image, mutation tests, and a 60-task human audit. It reports 95% for one human, 54% for its best tested model, and at most 21% strict-pair success among its tested models. | Missing Scratch has three distinct decisions, a V4 raster audit, and an interactive optical explanation. NavProbe has stronger public human and model breadth. Publish score and chance on identical pairs now. Close the remaining gap with two blind reviewers. Assess graphical variants in a new frozen release. |
| [Beat the AI](https://github.com/alex-epstein/innodata-hack) | The player answers from a flat map and watches the verified route on 3D terrain. The team reports model trials by template and release, hand-checks the reported tasks, and ties the demo to the same results used in its report. | Lead with the exact frozen diagrams and reveal the ray after both predictions. Move the main result above the pilot tables. Retain the industrial identity and use the recorded model replies in the reveal. |
| [Visual Task Factory](https://github.com/devtcu/Visual-Task-Factory) | A dashboard connects task browsing, fresh generation, and model tests. Its public repository includes multiple candidate pipelines and a brain-network task family with 105 cases and pilot evidence. | Keep the independent paths for a judge, a technician, and a reproducer. Use the existing Live Inspection route to demonstrate variation instead of adding unrelated task families. |
| [SIH 2025 Vision Craft](https://kjssc.somaiya.edu.in/en/view-announcement/1043/) and [INNOVIT1856](https://sairam.edu.in/first-prize-at-the-smart-india-hackathon-2025-software-edition-all-india-level/) | Institutions report winners for distinct problem statements. The [official SIH guidance](https://sih.gov.in/letters/Guidelines-College-SPOC.pdf) values clarity, practicability, impact, and user experience. [PIB documents the scale of SIH 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2201244&lang=2&reg=48). | Describe the operator, decision, and cost of false coverage in one story. A tabletop check is the feasibility demonstration. Field performance requires a separate inspection study. |
| [NASA Space Apps 2025 global winners](https://www.nasa.gov/learning-resources/stem-engagement-at-nasa/nasa-announces-2025-international-space-apps-challenge-global-winners/) | SkySense puts earth observation data into a concrete decision about when to schedule an activity. SpaceGenes+ gives researchers an interactive route into its scientific evidence. | Connect each optical finding to an operator decision and let judges get to the frozen input and supporting data from the result. |
| [Imagine Cup 2025 Argus](https://techcommunity.microsoft.com/blog/StudentDeveloperBlog/announcing-the-2025-imagine-cup-world-champion/4414342) and [2026 CopyFlag](https://news.microsoft.com/signal/articles/imagine-cup-2026-student-ai-competition/) | Argus demonstrates a specific assistive workflow with a wearable prototype. CopyFlag addresses a specific creator problem. | The pitch needs one operator, one inspection point, and one decision first. The benchmark methods and model scope come immediately after the reveal. |

The public percentages describe different datasets, model populations, and sampling methods. Compare the strength of the evidence directly. A cross-project accuracy ranking would require shared evaluation inputs.

## Presentation patterns applied to the current repository

| Verified reference | Pattern | Missing Scratch implementation |
| --- | --- | --- |
| [Kritrim, Smart India Hackathon 2025 hardware winner](https://github.com/Naveenmehta121/TEAM-OUROBONICS---SIH2025-WINNERS) | State the practical problem, demonstrate the working system, and give the reader a map to technical detail. | The README opens with the inspection decision, a playable example, and the exact verified diagram. |
| [Cart-to-Kitchen, Google Cloud GKE 2025 grand prize](https://cloud.google.com/blog/topics/developers-practitioners/winners-and-highlights-from-gke-hackathon) | Explain a single user decision before describing the stack. | Pair `0090` gives the judge two predictions and one controlled change before the documentation introduces scoring and architecture. |
| [Punchwalk, Meta Global AI Developer Hackathon 2026 startup winner](https://dev.meta.ai/resources/blog/meet-the-winners-of-the-meta-global-ai-developer-hackathon) | Keep inspection conclusions attached to the underlying evidence and document pipeline boundaries. | The reveal keeps model replies below the diagram, and each major claim links to a frozen case, original report or verification step. [Punchwalk repository](https://github.com/lucianobogo/punchwalk) |

The current [matched report](../site/v4-matched-prefix.json) covers all 200 frozen scenes and all 100 pairs for four direct API models in both input modes. It supersedes the earlier 102-scene checkpoint comparison. The [public verifier](../scratch/verify_public_evidence.py) re-scores the published report without provider keys.

## Remaining evidence, in order

| Priority | Owner | Acceptance evidence |
|---|---|---|
| Blind human readability | Two reviewers and the team coordinator | The replacement sheet scored 46/72 with exact option text accepted and 12/72 under the letter-only rule. Review the 24 explicit ambiguity flags before drawing conclusions about diagram readability. Collect a second independent sheet on the same packet. Publish pre-adjudication agreement and accuracy by task, ambiguity notes, and any adjudication. See [runbook](RUNBOOK.md#collect-the-evidence). |
| Physical setup | A teammate with a phone, mirror, target and carton | Overhead photos, both original mirror-view frames and predictions recorded before moving the carton. Include any disagreement with the simulated result. See [capture protocol](CAPTURE.md). |
| End-to-end rebuild | A teammate using a separate clean checkout | Supply an independent rebuild record with exact commit, manifest digest, environment, commands and 200 PNG comparisons. See [judge checklist](JUDGING.md). |
| Difficulty and rendering generalization | Benchmark owner after blind review | Measure variation within each task. Check print or alternative rendering in a separately frozen release after pilot review. Keep the V4 manifest immutable. |

## Demo sequence

Open the two-scene challenge. Ask the judge to decide whether the marked spot is visible in both diagrams. Reveal the rays and recorded replies, then show the four-model shared false-coverage finding. Finish at Evidence with the exact inputs, geometry and PNG checks, and the status of the independent and physical checks.

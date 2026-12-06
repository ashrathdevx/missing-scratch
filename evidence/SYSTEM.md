# System card

| Area | Scope |
| --- | --- |
| Purpose | Measure whether observed model replies distinguish mirror visibility, first obstruction, and repairs across answer-changing pairs. |
| Inputs | Frozen V4 has 200 diagrams in 100 pairs. Each case fixes one question, ordered choices, one label and one image hash. |
| Reference | Two geometric computations check each label. A separate V4 PNG decoder extracts geometry and recovers the label from the rendered diagram. |
| Evaluation | Four direct API models completed both image and question-only modes. The Haiku image repeat and the GPT-6 Luna Codex CLI evaluation are reported separately. |
| Scores | The strict parser accepts one offered option letter. Coverage counts valid choices. Both scenes must be correct to earn pair credit. |
| Known limits | One ideal finite horizontal mirror, point camera and target, opaque rectangles. No camera pose or orientation, lens field of view, calibration, lighting, glare, or image formation. A positive label means an idealized unobstructed reflected path reaches the point target, not that a real camera can resolve a defect. Difficulty labels are generator settings. |
| Missing validation | A second blind response sheet, reviewer agreement, tabletop observations, and a separately attributed teammate rebuild remain pending. |

[Technical architecture](../docs/TRD.md) · [Benchmark method](../docs/BENCHMARK.md) · [Evidence and limitations](SUBMISSION-EVIDENCE.md)

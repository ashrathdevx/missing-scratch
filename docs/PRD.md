# Product requirements

Missing Scratch measures whether vision models infer an idealized 2D reflected path from a diagram to a marked point. The camera and target are modeled as points, the mirror as a finite horizontal segment, and obstacles as opaque rectangles. The benchmark does not model camera orientation, lens field of view, calibration, or physical scratch detection.

| User | Task | Acceptance evidence |
| --- | --- | --- |
| Judge | Predict visibility in both frozen scenes and inspect the proof | [Pair 0090](https://missing-scratch-five.vercel.app/#evidence) loads both diagrams before enabling predictions. Both answers are needed before reveal. The model readout appears beneath each diagram. Reset restores the unanswered pair. |
| Evaluator | Compare the same cases and scoring rules across models | [Frozen V4](../datasets/v4/cases.json) contains 200 scenes, 100 matched pairs and three tasks. The [report](../site/v4-matched-prefix.json) covers four API models in both modes and reports strict pair accuracy and coverage. |
| Operator | Generate an inspection example and verify a prediction | [Live Inspection](https://missing-scratch-five.vercel.app/#live) creates fresh tasks. The application reveals the verified path after prediction. |
| Validation reviewer | Establish whether readers can solve the diagrams and whether a physical setup follows the model | The [handoff](../evidence/TEAM-HANDOFF.md) defines the 72-case independent review, separate tabletop pair 0000, and clean teammate rebuild. Results stay pending until verified. |

## Release scope

The browser experience includes Overview, Simulator, Live Inspection, Benchmark, Lab, and Evidence. Desktop and phone layouts support keyboard interaction and reduced motion. The frozen challenge and archived scores run without credentials. New provider runs and protected live features use optional credentials.

The benchmark assumes one ideal planar reflection to a point camera. It does not model camera pose or orientation, lens field of view, lens calibration, sensor response, lighting, glare, or industrial defect-detection performance. A valid geometry label means only that the idealized reflected path reaches the point without intersecting the modeled blockers; it does not establish that a real camera image contains the target. [System card](../evidence/SYSTEM.md) · [Technical requirements](TRD.md)

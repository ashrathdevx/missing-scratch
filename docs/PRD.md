# Product requirements

Missing Scratch helps judges and benchmark engineers check whether a vision model notices a change in reflected camera coverage. The reference task concerns a marked inspection point that a fixture change can hide.

| User | Task | Acceptance evidence |
| --- | --- | --- |
| Judge | Predict visibility in both frozen scenes and inspect the proof | [Pair 0090](https://missing-scratch-five.vercel.app/#evidence) loads both diagrams before enabling predictions. Both answers are needed before reveal. The model readout appears beneath each diagram. Reset restores the unanswered pair. |
| Evaluator | Compare the same cases and scoring rules across models | [Frozen V4](../datasets/v4/cases.json) contains 200 scenes, 100 matched pairs and three tasks. The [report](../site/v4-matched-prefix.json) covers four API models in both modes and reports strict pair accuracy and coverage. |
| Operator | Generate an inspection example and verify a prediction | [Live Inspection](https://missing-scratch-five.vercel.app/#live) creates fresh tasks. The application reveals the verified path after prediction. |
| Validation reviewer | Establish whether readers can solve the diagrams and whether a physical setup follows the model | The [handoff](../evidence/TEAM-HANDOFF.md) defines the 72-case independent review, separate tabletop pair 0000, and clean teammate rebuild. Results stay pending until verified. |

## Release scope

The browser experience includes Overview, Simulator, Live Inspection, Benchmark, Lab, and Evidence. Desktop and phone layouts support keyboard interaction and reduced motion. The frozen challenge and archived scores run without credentials. New provider runs and protected live features use optional credentials.

The benchmark assumes a single planar reflection. Camera calibration, multiple mirrors, and industrial defect-detection performance are outside the modeled scope. [System card](../evidence/SYSTEM.md) · [Technical requirements](TRD.md)

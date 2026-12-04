# 90-second judge walkthrough

1. **0–15 seconds.** Open the [frozen Evidence challenge](https://missing-scratch-five.vercel.app/#evidence). Ask whether the camera can see the marked point in each scene.
2. **15–45 seconds.** Let the judge predict both scenes. In pair `0090`, only carton A moves. Follow the first ray to the carton and the second ray through the mirror to the target. Read the model choices underneath each diagram.
3. **45–70 seconds.** Show that all four API models marked the blocked scene visible. Explain that a technician who trusts this answer could leave the marked point unchecked. Open the [matched Benchmark](https://missing-scratch-five.vercel.app/#benchmark) for the full denominators and valid-choice coverage.
4. **70–90 seconds.** Open the [submission evidence index](SUBMISSION-EVIDENCE.md) for the frozen PNGs, replies, verification steps, and pending validation. Present physical observations only once the team's original frames and records are verified.

## Physical camera pair

Recreate the separate tabletop protocol pair on a work surface with a camera, finite mirror, marked target, movable carton, and tape for position marks. Use the plan from the [evidence runbook](RUNBOOK.md#prepare-the-first-physical-session).

1. Fix the camera pose, mirror, and target. Confirm the target sits outside the direct view in the chosen setup.
2. Place the carton in the predicted reflected path. Record the prediction and save an overhead setup photo and the camera's actual frame.
3. Move only the carton clear of the predicted path. Record the prediction, take a second overhead photo, and save the second camera frame.
4. Log the observed label for each frame, capture provenance, and any mismatch or alignment deviation. The two frames document one physical pair.

## Model comparison

Use the exact frozen PNG in vision mode and the same question and ordered choices in both modes. The [runbook](RUNBOOK.md) covers batch execution, recovery, and publication. Keep Codex CLI results identified as an agent-run workflow. Record the selected model, CLI version, tool policy, and inputs before making a direct comparison.

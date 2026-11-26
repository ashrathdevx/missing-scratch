# 90-second judge walkthrough

1. **0–15 seconds.** Open [Live Inspection](https://missing-scratch-five.vercel.app/#live). Ask what the camera sees through the mirror in each generated scene.
2. **15–45 seconds.** Let the judge answer both scenes. Reveal the reflection and follow the ray to the first obstruction or the target.
3. **45–70 seconds.** Open the [frozen visibility example in Lab](https://missing-scratch-five.vercel.app/#lab/benchmark/0000-0) and compare model replies on its two diagrams. Gemini 3 Flash Preview marked both scenes Blocked. The clear scene is the miss. Show the [case record](PILOT-FINDING.md) and explain how the error could prompt an extra inspection.
4. **70–90 seconds.** Open [Evidence](https://missing-scratch-five.vercel.app/#evidence) to show where to verify the dataset, pilot, and reproduction. If physical frames are available and reviewed, show them beside their corresponding synthetic scenes and state the actual number of checks.

## Physical camera pair

Recreate the opening pair on a tabletop with a camera, finite mirror, marked target, movable carton, and tape for position marks. Use the plan from the [evidence runbook](RUNBOOK.md#prepare-the-first-physical-session).

1. Fix the camera pose, mirror, and target. Confirm the target sits outside the direct view in the chosen setup.
2. Place the carton in the predicted reflected path. Record the prediction and save an overhead setup photo and the camera's actual frame.
3. Move only the carton clear of the predicted path. Record the prediction, take a second overhead photo, and save the second camera frame.
4. Log the observed label for each frame, capture provenance, and any mismatch or alignment deviation. The two frames document one physical pair.

## Model comparison

Use the exact frozen PNG in vision mode and the same question and ordered choices in both modes. The [runbook](RUNBOOK.md) covers batch execution, recovery, and publication. Keep Codex CLI results identified as an agent-run workflow. Record the selected model, CLI version, tool policy, and inputs before making a direct comparison.

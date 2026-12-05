# Track 2 judging checklist

Source: [Hack2Skill's Track 2 criteria](https://hack2skill.com/event/innodata/?sectionid=6aee108b9be15aea67016065). Weights are indicative. The [submission evidence index](SUBMISSION-EVIDENCE.md) lists the current artifacts. The [team handoff](TEAM-HANDOFF.md) covers the remaining human, camera, and reproduction work.

| Criterion | Evidence available | Finish before submitting |
|---|---|---|
| Implementation · 25% | Seeded generator, exact manifest, Docker demo, reproducible scoring. The [clean rebuild](../site/reproduction.json) matched the v4 manifest and all 200 images. | Have a teammate repeat the rebuild and record their result. |
| Validity · 25% | Two geometry methods, checksums, answers recovered from all 200 PNGs, and held-out shortcut checks | Have two reviewers independently complete the 72-case packet. Report agreement, ambiguities and any exclusions. Question-only controls are complete for all four API models across all 200 cases. |
| Variation · 20% | Three tasks and 100 pairs. The report computes task-by-difficulty scores for both model modes. | Treat the difficulty labels as generated settings until measured results show how performance changes. |
| Engineering judgment · 15% | Corrected a synthetic shortcut and measured the effect. The report surfaces both diagrams when a model repeats an answer across an answer-changing pair. | Use the published four-model matched comparison and predeclared Gemini repeat study. Explain strict scoring and valid-choice coverage together. |
| Impact and communication · 15% | Paired judge challenge and live simulator | Show how false coverage can leave a target uninspected. Capture the fixed two-scene tabletop pair and report both observations, including mismatches. |

## Measured design finding

In the original 68 visibility cases, a single threshold on the movable blocker's vertical position matched 68/68 labels. In v2, the moved obstacle stays at the same height in both cases. The same feature's best threshold matches 34/68, even when chosen on those cases. This measures one dataset shortcut. It does not measure model performance or rule out other shortcuts.

The following notes document earlier dataset versions. Use the v4 manifest and matching review packet for the current evaluation.

## Finalist sequence

Open frozen pair `0090` and ask judges to commit both predictions. Reveal the trace and inspect the replies under each diagram. Show the shared error on 4/34 blocked scenes as the full-cohort finding. Use pair `0000` for the separate tabletop protocol. Report physical observations once the original frames have been captured and reviewed.

## Second-pass judge audit

The v2 visibility labels still separate perfectly on an in-sample interval of the movable obstacle's horizontal pixel coordinate (68/68). A single horizontal threshold scores 54/68. This is a diagnostic, not a generalization estimate. Do not present v2 as proof that a model reasons about optical geometry. Before freezing a competition dataset, counterbalance obstacle positions across diverse camera and target layouts so the same obstacle coordinate occurs with both labels, then rerun shortcut controls on held-out layout groups. Reissue the review packet and model reports against the new manifest.

## v3 counterbalance

Visibility pairs now occur in layout groups of two. Each group keeps two obstacle placements fixed and changes which placement intersects the ray by changing camera and target coordinates. A best-fit position-only interval and exact coordinate lookup both score 34/68 on the default dataset. This is an in-sample shortcut diagnostic for visibility, not a claim about other features, task types, or model performance. This historical check motivated the wider held-out audit shipped with V4.

## v4 obstruction and repair checks

In both tasks the two cases share the labeled obstacles and answer option order. The intervention moves the camera. Repair also keeps the alternatives in the same panel order. The tested labeled-obstacle, option-order and repair panel-order rules each scored 33/66 on held-out pairs. The tested camera-side-only rule scored 38/66 for obstruction and 36/66 for repair, so residual predictive cues remain possible. This is a synthetic design diagnostic. The four matched API comparisons are complete. The replacement blind-review sheet scored 46/72 with exact option text accepted and 12/72 under the letter-only rule. It contained 24 explicit ambiguity flags. A second independent sheet and agreement remain pending.

## Reference project comparison

[Visual Task Factory](https://github.com/alex-epstein/innodata-hack/) makes its playable task, reported subset, and recorded model results easy to find. It grounds its topographic tasks in USGS elevation data and publishes the model selection protocol and run artifacts. Missing Scratch uses synthetic inspection geometry, frozen counterfactual pairs, and matching question-only controls. Its artifact table makes clear which parts of that evaluation are measured and which still need data. The remaining validation gaps are independent human review, tabletop captures, and a teammate rebuild.

## Reproduce the current evidence

From a clean checkout on a machine with Docker, run:

```sh
python3 -m scratch.reproduce datasets/v4 --revision HEAD --platform linux/arm64 | tee rebuild-record.json
```

Share the resulting JSON with the team. It records the actual commit, build platform, manifest hash, and number of byte-identical images. The existing record identifies the earlier operator's build. A second operator has yet to submit a result.

The [V4 validation record](../site/validation-v4.json) records 200 independently cross-checked geometry labels, the 72 exact blank reviewer inputs, and held-out wording and camera-side checks. The smallest base-scene reflection margin to a mirror edge was 5.5 plan units. Expanding or shrinking obstacle footprints by half a plan unit changed the contact set in one obstruction case and one repair case (including alternatives). This checks geometry sensitivity. It does not assess whether readers can see the relevant details clearly. Record any diagram ambiguity in the blind review before deciding whether to revise the dataset.

The [tabletop capture plan](CAPTURE.md) and [recording sheet](physical.csv) contain predicted outcomes and filenames. Observations are blank. Send two original setup photos and two camera frames for cases 01 and 02, plus the filled observations and any discrepancies. Leave the camera, mirror, and target fixed between those two cases.

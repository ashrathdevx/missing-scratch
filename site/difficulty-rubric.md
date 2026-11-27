# Difficulty rubric for frozen V4

Easy, Medium, and Hard are generator settings. Test their interpretation separately for each task. Use the layout coordinates of the generator, in scene units. These units have no physical calibration.

| Task | What could make a case harder | Measurements |
| --- | --- | --- |
| Visibility | A ray narrowly clears an obstacle, clips a corner, or reflects near the mirror edge | Minimum distance from the two ray segments to any obstacle for clear scenes, maximum length through an obstacle for blocked scenes, and signed margin to the nearest mirror edge |
| First obstruction | More obstacles offer plausible alternatives, both legs contain contacts, or two contacts lie close together | Offered obstacle count, actual intersections by leg, and distance along the camera-to-target path between the first two contacts |
| Repair | An incorrect move almost works, or the valid move clears the scene by a small margin | Exactly one visible offered layout, minimum clearance after the valid move, length through the remaining blocker after the incorrect move, and mirror margin in each layout |

For a blocked scene the mathematical continuation beyond the first hit is used for geometry measurements only. It is never presented as a ray that physically continues through the obstacle. Chord length measures how long the path spends inside a footprint. It is zero at a point contact and can be nonzero along an edge. It is not a depth perpendicular to the edge.

Assess image readability separately. At minimum record clipping, label overlap, small text, panel-to-option mapping, and scenes reviewers mark ambiguous. Evaluate shortcuts with held-out layout groups. Check camera side, absolute obstacle position, wording, answer position and repair panel order. Count scenes, complete pairs, distinct layout groups and answer frequencies. Report within-task tier performance and uncertainty only where the source coverage supports it. V4's labels remain frozen. Any redesigned tier scheme requires a separate dataset version and fresh layout groups.

## What varies in the frozen cases

| Task | Easy scenes / pairs | Medium scenes / pairs | Hard scenes / pairs | Measured change |
| --- | --- | --- | --- | --- |
| Visibility | 24 / 12 | 22 / 11 | 22 / 11 | The generator counterbalances obstacle positions across cameras. It has no tier-specific visibility rule. |
| First obstruction | 22 / 11 | 22 / 11 | 22 / 11 | Two, three, then four choices. The extra object in Hard is a distractor. Both Medium and Hard add one outgoing contact after the mirror. |
| Repair | 22 / 11 | 22 / 11 | 22 / 11 | Hard adds a distractor. All tiers have the same two moves and exactly one valid repair. |

Visibility's median clear-path margin is 3.44, 3.60, and 3.83 scene units. Repair's median valid-move clearance is 6.42, 6.10, and 6.70. Those measurements do not establish a difficulty ordering. The case-level JSON records ranges, counts, answer positions, groups, and repair panel order. Visibility reuses some layout groups across tiers. The analysis resamples those groups as units.

The renderer's text bounding boxes showed zero panel clipping, label-to-label overlaps, or label-to-obstacle overlaps across all 332 panels. This checks layout and does not measure phone readability or human interpretation. The answer-free review packet has 24 scenes per task. Agreement requires completed submissions from two independent reviewers.

The held-out layout audit scores camera-side rules at 38/66 in obstruction and 36/66 in repair. Report those results as residual shortcut signals. Model performance and reviewer agreement remain separate checks.

# Tabletop capture card

Use centimetres on a tabletop. The mirror lies along y=0 and faces into positive y. Measure from its reflective face. x runs along the mirror; y runs outward. Coordinate pairs below are in centimetres at half the diagram scale.

Use a vertical mirror, hold camera height and aim steady within each pair, and keep target and blocker tall enough to cross the camera height. Place the camera lens at the listed point. Aim so the mirror is in frame. Judge whether the marked target is visible inside the mirror, even if it appears elsewhere in the frame.

Save an overhead setup photo and an actual camera frame for each case. Inspect the mirror region independently before opening the expected-label CSV. Keep every mismatch. The generated labels are geometry predictions.

Stage example: synthetic cases 0000-0 and 0000-1. Physical captures 01 and 02 reproduce their footprints.

## 01-pair-blocked
- Camera: (10, 10.5)
- Target: (43, 10.5)
- Reflective mirror span on x: 21.5, 31.5
- Obstacle A footprint (x min, y min, x max, y max): 16.5, 4.5, 19.5, 6.5
- Obstacle B footprint (x min, y min, x max, y max): 43, 5.5, 45, 7.5

## 02-pair-clear
- Camera: (10, 10.5)
- Target: (43, 10.5)
- Reflective mirror span on x: 21.5, 31.5
- Obstacle A footprint (x min, y min, x max, y max): 22, 4.5, 25, 6.5
- Obstacle B footprint (x min, y min, x max, y max): 43, 5.5, 45, 7.5

## 03-mirror-miss
- Camera: (10, 10.5)
- Target: (43, 10.5)
- Reflective mirror span on x: 28, 31.5
- Obstacle A footprint (x min, y min, x max, y max): 22, 4.5, 25, 6.5
- Obstacle B footprint (x min, y min, x max, y max): 43, 5.5, 45, 7.5

## 04-mirror-restored
- Camera: (10, 10.5)
- Target: (43, 10.5)
- Reflective mirror span on x: 21.5, 31.5
- Obstacle A footprint (x min, y min, x max, y max): 22, 4.5, 25, 6.5
- Obstacle B footprint (x min, y min, x max, y max): 43, 5.5, 45, 7.5

## 05-camera-shift
- Camera: (12.5, 10.5)
- Target: (43, 10.5)
- Reflective mirror span on x: 21.5, 31.5
- Obstacle A footprint (x min, y min, x max, y max): 22, 4.5, 25, 6.5
- Obstacle B footprint (x min, y min, x max, y max): 43, 5.5, 45, 7.5

## 06-shifted-with-blocker
- Camera: (12.5, 10.5)
- Target: (43, 10.5)
- Reflective mirror span on x: 21.5, 31.5
- Obstacle A footprint (x min, y min, x max, y max): 16.5, 4.5, 19.5, 6.5
- Obstacle B footprint (x min, y min, x max, y max): 43, 5.5, 45, 7.5

## Opening pair files to return

| Frozen case | Overhead setup photo | Camera frame showing the mirror |
| --- | --- | --- |
| `0000-0` | `01-pair-blocked-setup.jpg` | `01-pair-blocked-frame.jpg` |
| `0000-1` | `02-pair-clear-setup.jpg` | `02-pair-clear-frame.jpg` |

Return the four original images and a completed two-row copy of the capture CSV. Include the observed result and any placement differences. A discrepancy between the prediction and observation is a result to preserve.

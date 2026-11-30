# V4 held-out difficulty diagnostic

This is an exploratory analysis of already recorded V4 replies. It does not change the frozen difficulty assignments. A prospective evaluation on fresh layouts and independent human answers would be required to claim calibrated tiers.

Split whole layout groups using SHA-256 of `missing-scratch-v4-difficulty-v1:` followed by the layout group ID. The first four digest bytes, interpreted as a big-endian integer, assign a group to holdout when the remainder modulo three is zero. Both members of each pair must remain in one partition.

Fit feature ranks and cut points using development geometry only. Higher rank indicates a more challenging geometric condition. Use the following features with equal weight within each case:

- Visibility: smaller absolute mirror-edge margin and smaller obstacle clearance on visible scenes or smaller blocker chord on blocked scenes. Treat an absent obstacle contact or clearance as the lowest risk. Use separate development feature distributions for visible and blocked scenes.
- First obstruction: more offered obstacles, more actual contacts across both legs, and smaller path distance between the first two distinct blockers. A missing second blocker is the lowest risk for the gap feature.
- Repair: smaller valid-move clearance, smaller invalid-move blocker chord, and smaller minimum absolute mirror-edge margin across the offered layouts.

Use the mean of the two case ranks as the pair rank. Set thresholds at the one-third and two-thirds cuts of the ordered development pair ranks for each task. Keep ties together and report any empty cells. Use those fixed thresholds for held-out pairs. Do not adjust the formula or thresholds in response to the reported accuracies.

Compare the frozen and candidate tiers on the same held-out layouts. Report scene and strict pair counts by task and tier in both input modes. Use the existing bootstrap over layout groups to describe candidate-tier differences. A one-group cell is descriptive only. Keep the interval and report any overlapping or reversed ordering. This diagnostic is limited to the completed matched Gemini modes and cannot establish human difficulty.

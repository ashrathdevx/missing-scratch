# Team evidence handoff for frozen V4

The coordinator should give the three work items below to separate teammates where possible. Use the frozen manifest at `b1bb924611d7c0ef40a68d961309fa939f67535edd72f7a795e2c50859378423`. Keep original files and record collection dates. Open the public [Evidence page](https://missing-scratch-five.vercel.app/#evidence) or inspect its answer reveal only after submitting a blind review.

## Blind diagram review

Choose a coordinator who keeps the answer key. Record any prior exposure to the demo or answers for each reviewer. If a reviewer has seen the key, recruit a fresh reader.

From a clean checkout, prepare the two archives below in a new private working directory under `runs/`. If the verified archives already exist, use those originals and their matching key.

```sh
python3 -m scratch.blind --dataset datasets/v4/cases.json --count 72 --seed 73 --out runs/handoff/packet
python3 -m scratch.validation --dataset datasets/v4/cases.json --packet runs/handoff/packet --key runs/handoff/packet-private-key.json
(cd runs/handoff/packet && python3 -m zipfile -c ../reviewer-a.zip review.csv images)
cp runs/handoff/reviewer-a.zip runs/handoff/reviewer-b.zip
```

Send `runs/handoff/reviewer-a.zip` and `runs/handoff/reviewer-b.zip` privately to two people who have never seen the answer key. Each archive contains the same verified 72 diagrams, questions, and ordered choices. Never send the private coordinator key. Give reviewers these instructions:

1. Open each PNG next to its question in `review.csv`. Work independently. Use only the image and question. Avoid the repository, simulator, other reviewer, and model tools until you submit.
2. In the answer field, enter only one offered letter (`A`, `B`, `C`, or `D`); do not copy the option text. Leave it blank if you cannot decide. In the ambiguity field, enter exactly `yes` or `no`. If `yes`, add a short, specific note naming the unclear label, geometry, wording, or choice. Do not use variants such as `yess`; they cannot be scored consistently.
3. Save and return the original CSV as `reviewer-a.csv` or `reviewer-b.csv`. Tell the coordinator if you had seen any of the answers before reviewing. The coordinator should preserve both submissions before discussing any disagreements.

On receipt, run the following privately with the original V4 coordinator key:

```sh
python3 -m scratch.review --dataset datasets/v4/cases.json \
  --key runs/handoff/packet-private-key.json reviewer-a.csv reviewer-b.csv > runs/handoff/blind-review-result.json
python3 -m scratch.review --dataset datasets/v4/cases.json --summary-only \
  --key runs/handoff/packet-private-key.json reviewer-a.csv reviewer-b.csv > runs/handoff/blind-review-summary.json
```

For existing archives, substitute their original coordinator key. Review the aggregate `blind-review-summary.json` for publication. Report each reader's matches / 72 and agreements / 72 using the `*_over_all_cases` fields; give agreement among jointly answered cases separately. Keep the detailed issue list, notes, key and original CSVs private. Keep skips and invalid responses in the published denominators. Separate pre-adjudication counts from later decisions. Before publishing, summarize disagreements by task and inspect the original PNG, geometry, and wording. Record the suspected cause and evidence in a separate adjudication sheet. Remove personal information and private notes from the public summary. Do not repeat the review after discussing a case and treat the new answer as independent.

The V4 pixel audit flagged `0070-0` as sensitive under a ±3 pixel boundary perturbation. It is outside the 72-case packet. Check it as a separate follow-up after the blind responses are locked. A renderer fix must be regression-tested and published under a new frozen version if it changes a scored input.

The first submitted review used option text for many answers and nonstandard ambiguity values; see the [review interpretation](REVIEW-CLARITY-TRIAGE.md). Preserve that original sheet unchanged. The stricter instructions above apply only to a new review. The review command can summarize one returned CSV when a second reader is unavailable; such a report leaves inter-reviewer agreement undefined. It accepts exact option text for historical submissions, reports that format separately, and counts only literal `yes` as an explicit ambiguity response. Nonstandard values, blank fields, and comments are listed separately.

## Opening tabletop pair

Use [the capture card](CAPTURE.md) and the [two-row capture sheet](opening-pair-captures.csv), copied to `runs/handoff/opening-pair-captures.csv`. Enter your own predictions and zoned timestamps in the CSV before checking the camera view. The geometry predictions are already listed in the plan. Place the camera at (10, 10.5) cm, the target at (43, 10.5) cm, and the reflective span at x = 21.5–31.5 cm on y = 0. Keep carton B at x = 43–45, y = 5.5–7.5 cm. Keep camera aim, height, and target fixed. Move carton A along x only, from x = 16.5–19.5 to x = 22–25 cm with y = 4.5–6.5 cm.

| Frozen scene | Geometry prediction | Return these original files |
|---|---|---|
| `0000-0` | Blocked | `01-pair-blocked-setup.jpg`, `01-pair-blocked-frame.jpg` |
| `0000-1` | Visible | `02-pair-clear-setup.jpg`, `02-pair-clear-frame.jpg` |

Save the overhead photo and original camera frame for each setup. Judge the mark inside the mirror independently and record the observation, capture date, and any deviations in a copy of the CSV named `opening-pair-observations.csv`. Keep all disagreements. Place the four files beside that CSV. Validate the bundle with:

```sh
python3 -m scratch.physical runs/handoff/opening-pair-observations.csv \
  --plan runs/handoff/opening-pair-captures.csv --opening-pair
```

The deliverable is a tabletop check on one pair. The V4 judge walkthrough uses `0090-0` and `0090-1`, a separate frozen pair. Keep the scopes explicit when presenting both.

## Independent clean rebuild

One teammate should use their own clean clone, Docker and Python to run:

```sh
python3 -m scratch.reproduce datasets/v4 \
  --revision ab5b79ddd6345f803efb6636110e6a5c93bdc0e0 \
  --platform linux/arm64 --record rebuild-v4.json
```

Return `rebuild-v4.json` and confirm independently who ran it, when, and whether any steps needed adjustment. The coordinator can verify the contents with `python3 -m scratch.rebuild_record rebuild-v4.json`. Passing means the pinned manifest and all 200 PNGs match. A valid file does not independently establish who operated the machine.

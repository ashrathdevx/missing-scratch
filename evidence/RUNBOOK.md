# Evidence runbook

Use the frozen V4 manifest throughout. The published comparison already covers four models and both input modes. Use the commands below for reproduction, validation, or separately recorded new runs. [Current run scopes](../docs/BENCHMARK.md)

## Reproduce the frozen release

From a clean checkout with Git history and Docker available, run the command below from the repository root. The rebuild uses a committed Git snapshot without local working files or Docker layer-cache reuse. It builds only the generator stage so a bundled copy of the frozen data cannot satisfy the check. The manifest and every image must match byte for byte. Keep the JSON and record who ran it, on what host and when. The original freeze used Linux ARM64.

```sh
python3.14 -m scratch.reproduce datasets/v4 --revision ab5b79ddd6345f803efb6636110e6a5c93bdc0e0 --platform linux/arm64 --record rebuild-v4.json
```

## Collect the evidence

Use the two existing verified archives when available. To regenerate the same answer-free selection from a clean checkout:

```sh
python3 -m scratch.blind --dataset datasets/v4/cases.json \
  --out runs/judge-review-72-v4 --count 72 --seed 73
```

Share the packet directory with reviewers. Retain the sibling coordinator key privately.

1. **Shortcut diagnostic.** Open Evidence → Download diagnostic. Each visibility fold holds out both camera layouts and their paired images. Interval rules are fit on the remaining groups. Exact coordinate lookup uses the training majority for ties and unseen positions. The audit tests obstacle position for visibility and also covers obstacle labels, camera side, option order, and panel order where applicable. See the [audit output](../datasets/v4/validity-audit.json) and the [case study](PILOT-FINDING.md) for residual signals and prompt-only rules.
2. **Blind review.** Give the same answer-free packet to two different reviewers. Ask each to complete the CSV independently and note ambiguous diagrams. Keep the coordinator key offline. Run the command below once both are back. Archive the original CSVs and the pre-correction agreement counts overall and by task. For each reported issue, log the case ID, adjudicator, decision and rationale. Keep pre-adjudication counts. If a future release changes cases or labels, freeze a new manifest and regenerate the packet before evaluating it.
3. **Models.** Use the same frozen case list and ordered choices in both modes. Store each model and trial in a separate checkpoint. Re-score the current public results without making requests. Keep calibration, smoke, and repeat trials identifiable when adding evidence.
4. **Physical checks.** Tape the tabletop positions, fix camera height and aim, and verify the target is outside the direct view for reflected checks. Record the prediction before looking at the live camera view. Photograph each setup and save the corresponding camera frame. Start with the separate fixed tabletop pair `0000`. Record clear and blocked views with the same camera, mirror, and target. Report setup limitations, calibration deviations and every mismatch. Keep private footage outside public assets unless cleared.

```sh
.venv/bin/python -m scratch.review --require-complete \
  --dataset datasets/v4/cases.json \
  --key runs/judge-review-72-v4-private-key.json \
  runs/reviewer-a.csv runs/reviewer-b.csv > runs/human-review.json

# Repeat with the available exact model ID and both modes for each provider.
.venv/bin/python -m scratch.evaluate --dataset datasets/v4/cases.json \
  --provider gemini --model YOUR_MODEL_ID --mode vision \
  --max-requests 200 --record runs/gemini-vision.jsonl

# Explicitly name the completed official logs. Do not include smoke logs.
.venv/bin/python -m scratch.publish_reports --dataset datasets/v4/cases.json \
  --out runs/new-model-reports.json runs/gemini-vision.jsonl runs/gemini-question-only.jsonl \
  runs/claude-vision.jsonl runs/claude-question-only.jsonl \
  runs/third-model-vision.jsonl runs/third-model-question-only.jsonl

cp runs/tabletop-v4/physical.csv runs/physical.csv
# Fill the sheet and store photo references relative to runs/physical.csv.
.venv/bin/python -m scratch.physical runs/physical.csv --plan runs/tabletop-v4/physical.csv > runs/physical-report.json
```

## Finalist demo

Use synthetic pair `0090` for both judge predictions and the model-error reveal. Use reviewed physical frames for pair `0000` once captured. [90-second walkthrough](DEMO.md)

### Resume the model matrix

The completed original matrix is in [model-progress.json](../site/model-progress.json). It contains 1,200 replies across three models and two input modes. The two primary Haiku runs contribute 400 more replies to the [matched cohort](../site/v4-matched-prefix.json). The replacement Gemini model uses its own checkpoint folder so it cannot overwrite the original Gemini run. The unused OpenAI checkpoint remains in the local records. See the [matrix revision](../docs/BENCHMARK.md#matrix-revision).

```sh
.venv/bin/python -m scratch.model_matrix --dataset datasets/v4/cases.json \
  --gemini gemini-3.5-flash-lite --groq qwen/qwen3.8-27b --openai gpt-5-mini \
  --out runs/official-v4/gemini-3.5-flash-lite --execute --only gemini
```

Only the provider selected by `--only` is called. Load that provider's credential locally. To resume Groq, use `--out runs/official-v4 --only groq --mode vision`. Keep the same model ID, folder, and mode when resuming. The runner verifies the successful prefix against the frozen inputs and can resume from the first missing case. The optional `--request-interval` overrides the pause for one selected provider. Respect provider cooldowns before retrying.

### Run Groq within the project quota

For `qwen/qwen3.8-27b`, start with one image request every 22 seconds if your project has a 7,000 input tokens/minute limit. Run the two modes separately so their requests do not compete for the same quota. Check the provider's current limits before adjusting the interval.

```sh
.venv/bin/python -m scratch.evaluate --dataset datasets/v4/cases.json \
  --provider groq --model qwen/qwen3.8-27b --mode vision \
  --max-requests 200 --request-interval 22 --record runs/groq-vision.jsonl
```

If a run stops at a rate limit, wait for the quota to recover and use `--resume-from` with the interrupted log and a fresh `--record` path. Set `--max-requests` to the remaining case count. Keep the model, dataset and mode identical.

### Prepare the first physical session

The capture card and a CSV with six expected labels can be regenerated with:
```sh
.venv/bin/python -m scratch.camera_plan --replay datasets/v4/replay.json --out runs/tabletop-v4
```

Use capture 01 and 02 for the stage example. Do not claim a camera outcome until the corresponding frame has been recorded and checked.

### Resume an interrupted provider run

Once the provider is available, repeat the original command with the same dataset,
provider, model and mode. Add `--resume-from path/to/interrupted.jsonl` and
point `--record` to a fresh file. The runner copies the successful prefix and
retries from the first failure. The request cap applies to new calls. Keep both
logs for audit and publish only the complete replacement.

For just the two opening captures, use the [two-row capture sheet](opening-pair-captures.csv).
Record the actual image files, observations, and the operator’s original
predictions with their zoned timestamps. Add `--opening-pair` to the physical-report command. Report the
result as one physically checked pair.

If one provider has stopped and another is still running, use the same matrix command with `--only gemini`, `--only groq`, or `--only openai` to resume only the stopped provider. Never start a second writer for the same provider and output folder. Run the full matrix once all six checkpoints are complete to assemble its aggregate.

Use `python -m scratch.validation --packet PATH_TO_PACKET --key PATH_TO_COORDINATOR_KEY` to check the reviewer inputs and regenerate the public validation record. Keep the coordinator key and completed private submissions outside the site directory.

### Interpret difficulty results

Generate the diagnostics with `python -m scratch.difficulty`. See the [V4 rubric](../site/difficulty-rubric.md) for the predefined measurements and the differences the generator actually creates. The within-task report resamples complete layout groups using 2,000 draws. Some visibility layout groups span tier boundaries, so contrasts reuse the same group draws. Treat the 95% percentile intervals as exploratory, especially with 11–12 pairs per cell. A reported interval is not adjusted for multiple comparisons. The separate [held-out candidate diagnostic](V4-DIFFICULTY-DESIGN.md) can be regenerated with `python -m scratch.difficulty_holdout`. It uses existing Gemini replies and leaves frozen labels intact.

The recovery fixture runs with `python -m unittest discover -s tests -p test_model_matrix.py`. It interrupts a run after the first reply, verifies that the prefix survives byte for byte, rejects changes to the manifest, model, mode, and case order, and scores the resumed outputs. It uses synthetic replies and makes no provider requests.

To publish the official matrix progress and any complete modes together, run
`python -m scratch.snapshot` from the repository root. It checks each checkpoint
against the manifest, model and mode. It excludes partial modes from the score
report and preserves their counts in the progress snapshot. Review both changed
site JSON files before publishing. To resume one mode after its provider runner
has exited, pass `--only PROVIDER --mode vision` or `--only PROVIDER --mode question-only`.
The runner holds a per-provider lock so duplicate processes cannot append to the
same provider's logs.

### Simulator practice pilot

The Simulator replies come from the answer-free 2D view of each practice scene and the same ordered choices shown to players. Mode is with image. Answers are checked by the Simulator geometry. Replies belong to these ten practice cases and are excluded from the frozen V4 Benchmark scores and the six-scene Inspection Round.

The published practice record links each reply to a case and diagram SHA-256. To publish from the capture manifest and checkpoint logs, run `python -m scratch.practice_pilot --dataset PATH_TO_CAPTURE_MANIFEST GEMINI_LOG GROQ_LOG`. The publisher checks the checkpoint identity, order, input hashes and PNG bytes before copying the exact model inputs into the site.

### V4 pixel audit and repeated trials

Run `python -m scratch.pixel_audit` to decode the frozen diagram geometry, obstacle labels, and repair panel headings from the PNGs. The decoder uses the V4 palette and glyph vocabulary. It passes the decoded coordinates to the existing two geometry methods and compares the resulting answer against the key. The ±3 pixel sensitivity check jointly expands or contracts the mirror span and blocker footprints. It flags a changed answer or loss of a unique repair. It is a diagnostic for this release, not a physical error tolerance or a general OCR claim. Keep V4 unchanged.

The predeclared repeat sample and selection rule are in [V4-STABILITY-PLAN.json](V4-STABILITY-PLAN.json). It uses nine whole pairs across task and difficulty so a three-trial run needs 108 requests per model instead of 1,200. Use `python -m scratch.stability run` and `python -m scratch.stability report`. Supply the exact provider and model when running another model. Requests use the original letter-only prompt and provider defaults. Record active checkpoint counts and complete trials separately. Agreement is the count of scenes with the same valid choice across all completed trials. Turn the sample into a full-dataset repeat only through a separate declared plan and quota.

Run `python -m scratch.evidence_report` with the complete official checkpoint files to regenerate `site/v4-evidence.json`. Independent random guessing uses the number of offered options per scene. Pair chance is the product of the two scene probabilities. An image request is detected by wording such as “provide the image” and retains its zero score under the frozen scoring rule.

### Export the Claude Haiku extension

The extension uses the exact frozen V4 inputs. The primary image run and question-only run form the matched comparison. The independent second image trial measures answer agreement on the same 200 cases. Use separate checkpoints for the two image calls to each case. The exporter requires the shared Haiku settings in each checkpoint header.

```sh
python3 -m scratch.claude_extension \
  runs/claude-v4/matched-image/anthropic-vision.jsonl \
  runs/claude-v4/matched-text/anthropic-question-only.jsonl \
  runs/claude-v4/image-repeat/anthropic-vision.jsonl > site/v4-claude-replies.json
python3 -m scratch.verify_public_evidence
```

The archive contains original reply text, case IDs, and hashes of the source checkpoints. Keep credentials and full run logs outside the public tree. The ten Simulator cases have separate practice replies from each recorded model. Use the practice capture manifest for that export.

# Reading the Missing Scratch benchmark

The unit of work is a frozen inspection diagram with one question and ordered options. The V4 manifest binds the prompt, options, label, and PNG hash. The evaluation checks whether a model can infer a reflected optical path from the pixels.

## Tasks and denominators

| Task | V4 scenes | V4 pairs | Decision |
| --- | ---: | ---: | --- |
| Visibility | 68 | 34 | Can the camera see the marked target through the mirror? |
| First obstruction | 66 | 33 | What blocks the path first when traced from the camera? |
| Repair | 66 | 33 | Which offered layout restores the reflected sightline? |
| Total | 200 | 100 | One correct answer per scene |

Each matched pair flips the reference answer through a controlled layout change. A strict pair is correct only when both members are correct. A false-visible rate uses **blocked visibility scenes** as its denominator.

## Which report answers which question?

| Scope | Artifact | Reading rule |
| --- | --- | --- |
| Complete frozen modes | [Model reports](../site/model-reports.json) | Scores require all 200 scenes in a mode. Model names and input conditions are explicit. |
| Same-input model comparison | [Shared cohort](../site/v4-matched-prefix.json) | Use only the whole pairs available in both input modes for every model included in the comparison. This is a partial ordered cohort when any matched mode is incomplete. |
| Stability | [Predeclared sample](../evidence/V4-STABILITY-PLAN.json) and [results](../site/v4-stability.json) | Count unique diagrams separately from trial calls. Report recurring false-visible errors, answer agreement, and correctness changes. |
| Planned matrix | [Checkpoint counts](../site/model-progress.json) | Successful replies indicate progress. A mode enters the full report once complete. |
| Earlier experiments | [Pilot record](../site/lab-pilot.json) and [practice record](../site/practice-pilot.json) | Pilot, Codex CLI, and Simulator scores have their own input scopes. |

## Matrix revision

On December 1, 2026 the original OpenAI GPT-5 mini credential was rejected as expired, with zero successful replies in either mode. The owner authorized a replacement. The third model is Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`). Availability and pacing probes are excluded from the matrix. It uses the same V4 inputs, parser, and two modes. Its checkpoint is kept in a separate model directory. The original OpenAI checkpoint remains in the local run records. This matrix compares three model IDs across two providers.

## Grading and uncertainty

The same frozen question and ordered choices are used with and without the PNG. The parser accepts one offered option letter after case normalization and outer whitespace removal. Non-answers count as incorrect. The diagnostic reports separate wrong valid choices, blanks, image requests, and other invalid replies. Raw successful checkpoints remain private. The downloadable reports include normalized choices and hashes of their source logs.

The random baseline samples uniformly from the offered options. Pair chance is the product of the two scene probabilities. Matched image-minus-question-only intervals resample whole layout groups so closely related scenes remain together.

The task tiers are generator settings. The [held-out geometry diagnostic](../site/difficulty-holdout-v4.json) found overlapping difficulty. V4 labels remain fixed. The synthetic setup approximates one planar reflection and gives no estimate of field defect-detection performance.

## Re-score the evidence

```sh
python3 -m scratch.verify_release
python3 -m scratch.verify_public_evidence
```

The second command recomputes scene and pair scores from published normalized choices, verifies cohort membership and the repeat sample, and checks the reported matched intervals. The check establishes consistency with the published choices. Provider provenance remains tied to the original checkpoint hashes and run records.

# Reading the Missing Scratch benchmark

Frozen V4 contains 200 scenes and 100 pairs. The primary comparison uses four direct API models on the same cases in both input modes. Each scene has one question and ordered options. The V4 manifest binds the prompt, options, label, and PNG hash. The evaluation checks whether a model can infer a reflected optical path from the pixels.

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
| Original API matrix | [Model reports](../site/model-reports.json) and [checkpoint counts](../site/model-progress.json) | The initial three models contributed 1,200 replies across six complete modes. |
| Primary matched API comparison | [Shared cohort](../site/v4-matched-prefix.json) | 1,600 replies across eight complete 200-scene runs, including Haiku’s primary image and question-only runs. |
| Stability | [Predeclared sample](../evidence/V4-STABILITY-PLAN.json) and [results](../site/v4-stability.json) | Count unique diagrams separately from trial calls. Report recurring false-visible errors, answer agreement, and correctness changes. |
| Haiku replies and repeat | [Original replies](../site/v4-claude-replies.json) | 400 primary replies and 200 additional image-repeat replies on the same scenes. |
| Original question-only replies | [Gemini API and GPT-6 Luna via Codex CLI](../site/v4-question-only-replies.json) | The two Gemini runs are part of the API matrix. The 200-reply CLI text run is reported separately. |
| Original Codex CLI image replies | [GPT-6 Luna with the frozen PNGs](../site/v4-codex-image-replies.json) | The CLI image run covers the same 200 case IDs. |
| Earlier experiments | [Pilot record](../site/lab-pilot.json) and [practice record](../site/practice-pilot.json) | Pilot, Codex CLI, and Simulator scores have their own input scopes. |

## Matrix revision

On December 1, 2026 the original OpenAI GPT-5 mini credential was rejected as expired, with zero successful replies in either mode. The owner authorized a replacement. The third model is Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`). Availability and pacing probes are excluded from the matrix. It uses the same V4 inputs, parser, and two modes. Its checkpoint is kept in a separate model directory. The original OpenAI checkpoint remains in the local run records. This original matrix compares three model IDs across two providers. Haiku joined the full matched cohort through a separate verified archive.

## Grading and uncertainty

The same frozen question and ordered choices are used with and without the PNG. The parser accepts one offered option letter after case normalization and outer whitespace removal. Strict accuracy divides correct choices by all assigned scenes. Valid-choice coverage divides replies with a valid option by all assigned scenes. Accuracy among valid choices divides correct choices by valid choices and is undefined when coverage is zero. A request for visual context earns zero under the strict rule. The diagnostic reports separate wrong valid choices, blanks, image requests, and other invalid replies. Full checkpoint files remain private. The question-only download publishes the original response text and frozen case ID for each Gemini and Codex CLI reply. The reports include normalized choices and hashes of their source logs.

The random baseline samples uniformly from the offered options. Pair chance is the product of the two scene probabilities. Matched image-minus-question-only intervals resample whole layout groups so closely related scenes remain together.

The task tiers are generator settings. The [held-out geometry diagnostic](../site/difficulty-holdout-v4.json) found overlapping difficulty. V4 labels remain fixed. The synthetic setup approximates one planar reflection and gives no estimate of field defect-detection performance.

## Claude Haiku extension

Claude Haiku 5.5 (`claude-haiku-5-5`) adds 400 matched API replies and a separate 200-reply image repeat on V4. Across models, the direct API evidence contains 1,600 matched replies and 200 repeat replies. The repeat uses the same 200 unique scenes. It measures agreement across two image trials and is reported separately from the primary Haiku row. All published Haiku runs use a 1,024-token output cap with adaptive thinking disabled. Preliminary trials with the earlier 512-token cap often exhausted the budget before returning an answer. Those trials and the diagnostic calls are excluded from the 1,800 total. The ten Simulator cases have their own recorded Haiku image replies. [Original Haiku replies, hashes, and scores](../site/v4-claude-replies.json)

## Haiku Simulator practice

The ten recorded image-based practice questions are a separate set. Haiku 5.5 got **4/10 correct under strict scoring**, with **7/10** replies in the required single-letter format. Its choices matched on **6/10** when the three explicit final letters in longer replies were read as a diagnostic. The diagnostic adds no strict credit.

| Practice case | Explicit final choice | Choice comparison | Strict score |
| --- | --- | --- | ---: |
| [Check a replacement mirror](https://missing-scratch-five.vercel.app/#lab/dock/mirror-alignment) | B · Past the mirror edge | Matches | 0/1 |
| [Diagnose a new parts rack](https://missing-scratch-five.vercel.app/#lab/cell/return-path) | C · At an obstacle after reflection | Matches | 0/1 |
| [Recover the bracket inspection spot](https://missing-scratch-five.vercel.app/#lab/cell/hard/1) | A · Slide the mirror sideways | Differs | 0/1 |

The diagnostic reads a terminal standalone option letter in an otherwise invalid Haiku practice reply. Lab reveals the original text and the choice comparison after prediction. [Recorded practice inputs and replies](../site/practice-pilot.json)

## Codex CLI method

Each question used a fresh ephemeral CLI session with a read-only sandbox and an empty working directory. The runner requested GPT-6 Luna, supplied the frozen question and ordered choices, and attached the exact hashed PNG for the image run. The question-only run used the same prompt without an attachment. It excluded replies with observed tool activity and scored the final reply using the same frozen option parser. The download records the CLI version and runner policy. Both 200-scene CLI conditions are auditable separately from the direct API matrix. Results reflect the requested model running through the Codex CLI harness.

## Re-score the evidence

```sh
python3 -m scratch.verify_release
python3 -m scratch.verify_public_evidence
```

The second command recomputes scene and pair scores from published normalized choices, verifies cohort membership and the repeat sample, checks the reported matched intervals, and re-scores the 800 original Gemini and Luna replies and verifies all 600 Haiku replies against the frozen prompts and image hashes. The check establishes consistency with the published choices. Provider provenance remains tied to the original checkpoint hashes and run records.

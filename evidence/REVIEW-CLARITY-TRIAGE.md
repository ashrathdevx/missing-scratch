# Review-driven clarity triage

## Scope of this review

One 72-case sheet was returned against the frozen V4 sample using seed 73. The packet images and prompts were matched to the frozen sample. This is one reader's diagnostic review; it is not inter-reader agreement, and reviewer independence and prior exposure are unverified.

## What the sheet supports

The published scoring report records:

- **46/72** correct when exact option text is accepted: 21/24 visibility, 12/24 first-obstruction, and 13/24 repair.
- **12/72** under the requested letter-only rule.
- **9** blank answers and **2** answers that did not match a choice.
- **24** explicit ambiguity flags and **11** nonstandard flag entries.

The large difference between letter-only and option-text scoring shows that answer formatting affected the strict score. The ambiguity flags are a signal for follow-up, but the comments in the submitted sheet do not identify a specific diagram feature, label, or phrase to revise. They therefore cannot support a case-by-case diagnosis of why a diagram was unclear. Do not treat every flag as proof that its task is defective.

## Changes made without changing V4

- The submitted V4 images, prompts, answers, manifest, and model scores remain frozen.
- Product and evidence copy now describes the benchmark as an idealized 2D path check to a point target.
- Follow-up review instructions require one canonical option letter, exactly `yes` or `no` for ambiguity, and a specific note when `yes` is selected.
- The public report distinguishes reviewer-reported flags from adjudicated diagram defects.

## How to revise a task responsibly

Before changing a flagged task, obtain a case-specific reason from a fresh reader: identify the confusing geometry, label, wording, or answer choice. Keep the V4 artifact unchanged. If the reason supports a design correction, place the correction in a new dataset version, record the old and new task IDs, and rerun geometry verification, image decoding, and model evaluation for that new version. Do not backfill a rationale into the original sheet.

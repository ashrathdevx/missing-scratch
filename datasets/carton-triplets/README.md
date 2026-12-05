# Equal-distance carton moves

This frozen visibility diagnostic has 12 new layouts and 36 diagrams, separate from V4. Each original has two edits. Only carton A moves horizontally, by the same distance in opposite directions. One edit changes visibility and the other preserves it. Six originals are blocked and six are clear. The flip goes left on six layouts and right on six. The original question and choice order stay fixed within each layout. Opaque shuffled case IDs and single-image requests hide the role and the other two diagrams from the model.

Both geometry solvers and the PNG decoder check the labels. All 36 survive the decoder’s three-pixel perturbation. The stored scene coordinates let a reader measure either move. The release contains no provider results yet.

## Verify

From the repository root, install the project dependencies and run:

```sh
python -m unittest discover -s tests -p test_triplets.py
python -m scratch.triplets --build /tmp/new-carton-triplets
```

Use a fresh output directory for regeneration. Use the committed manifest and images for all model runs. PNG compression can vary by platform. The tests pin the frozen manifest hash and verify each frozen input.

## Evaluate a named model

Set the provider credential locally. Set PROVIDER to openai or anthropic and MODEL to the exact accessible API model ID. Use a different output directory per provider and model.

```sh
for mode in vision question-only; do
  python -m scratch.evaluate --dataset datasets/carton-triplets/cases.json \
    --provider "$PROVIDER" --model "$MODEL" --mode "$mode" --max-requests 36 \
    --record "runs/triplets/$PROVIDER/$MODEL/$mode.jsonl" || break
done
python -m scratch.triplets --compare "runs/triplets/$PROVIDER/$MODEL/vision.jsonl" \
  "runs/triplets/$PROVIDER/$MODEL/question-only.jsonl"
```

The runner records the prompt hash, input image hash where applicable, raw reply and case ID. A complete comparison requires 72 successful replies per model. Resume interrupted runs with the existing evaluator’s --resume-from option and a fresh --record path. The comparison rejects missing rows, transport errors, mismatched modes, input hashes, models or manifests. A successful request with an invalid answer receives zero credit.

Report scenes correct /36 and three layout scores, each /12: original plus flip both correct, original plus preserving edit both correct, and all three correct. One layout changes the strict rate by 8.3 percentage points. Publish the two complete checkpoint logs alongside each comparison. The geometric reference is independent of model responses. A strict triplet score describes this small synthetic cohort only.

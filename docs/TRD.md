# Technical requirements and architecture

The system has two execution paths. Frozen V4 replays fixed evaluation inputs and published results. Live Inspection generates separate tasks and verifies a session's predictions.

```mermaid
flowchart LR
    A[Seeded layouts] --> B[Geometry and PNG validation]
    B --> C[Frozen V4 manifest and PNGs]
    C --> D[Matched API and CLI evaluation]
    D --> E[Published reply and score artifacts]
    C --> F[Judge challenge and Lab]
    E --> F
    G[Live task generator] --> H[Session predictions]
    H --> I[Verified live reveal]
```

| Layer | Implementation and checks |
| --- | --- |
| Generator | Python and Pillow produce ordered cases and PNGs. The V4 manifest stores each case ID, pair, task, difficulty, prompt, ordered choices, answer, image hash, and trace. |
| Reference labels | The virtual-target construction and equal-slope method compute the reflected point. Segment clipping and edge intersections cross-check obstacle contacts. Exact arithmetic is used through label computation. The PNG decoder derives scene geometry from the rendered input before checking the same reference. |
| Reports | The evaluator validates manifest identity and ordered checkpoint prefixes. Published files contain normalized choices, strict scores and selected original reply archives. A strict pair earns credit when both answers are correct. [Benchmark method](BENCHMARK.md) |
| Browser | Static HTML, CSS, JavaScript and SVG use the frozen bundle. The Evidence reveal waits for decoded images and two predictions. Verified rays use the coordinates of the frozen input. Model replies sit in a caption outside the optical drawing. |
| Live runtime | FastAPI serves the public app and API on the same origin. Compose uses a persistent SQLite volume and a read-only container root. Vercel uses PostgreSQL for live state across invocations. The optional Go server hosts the frozen build. [Live API](LIVE-BACKEND.md) · [Deployment](VERCEL.md) |

## Boundaries

V4 models a point camera and target, an ideal finite horizontal mirror, and opaque rectangular blockers in 2D. The separately generated live tasks may use additional geometry such as mirror orientation and camera aim. The browser Simulator uses its own numerical scene geometry and case-level practice records.

Bind new reports to the exact manifest. A changed image, prompt, option order, or reference label requires a newly frozen release. Docker and the original V4 source revision support byte comparison across builds. Publish derived aggregates and approved reply archives, and keep credentials, private checkpoints, and blind reviewer keys outside the public tree. [Rebuild guide](../site/rebuild-guide.md) · [Runbook](../evidence/RUNBOOK.md)

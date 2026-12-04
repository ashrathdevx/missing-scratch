# Live Inspection API

Open [Live Inspection](https://missing-scratch-five.vercel.app/#live), [Swagger](https://missing-scratch-five.vercel.app/docs), or the [OpenAPI schema](https://missing-scratch-five.vercel.app/openapi.json). For local use, run `docker compose up --build` and open [the local app](http://127.0.0.1:8000/#live).

## Generate, predict, and reveal

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Check service readiness and API version. |
| `POST /api/tasks/generate` | Generate one scene with `{"kind":"visibility"}`. Supported kinds are `visibility`, `obstruction`, and `repair`. |
| `POST /api/tasks/generate-pair` | Generate two linked scenes with the same request body. |
| `GET /api/tasks/{task_id}` | Read the question, choices, and input image URL. |
| `POST /api/tasks/{task_id}/predict` | Lock an exact returned choice using `{"prediction":"<choice>"}`. |
| `GET /api/tasks/{task_id}/reveal` | Inspect the verified answer, prediction, and evidence. |
| `GET /api/tasks/{task_id}/reveal/image` | Display the verified diagram and ray. |

Use the same session throughout. When scripting, use a curl cookie jar with `-b` and `-c` on each request. In a pair, both predictions must be locked before either reveal. A second attempt to change a locked answer returns HTTP 409.

## Where data lives

- The [frozen V4 benchmark](../datasets/v4/cases.json) is shipped as static data with exact PNGs and reference answers. Live Inspection runs generate separate V3 tasks.
- Compose uses SQLite on the `inspection-data` volume. [Vercel uses PostgreSQL](VERCEL.md) to retain live state across invocations.
- Operator requests use `Authorization: Bearer <operator-token>`. Live judge model calls also require an existing prediction, `X-Judge-Code`, an allowed OpenRouter model, and positive server-side call budgets. See the [provider setup](API-SETUP.md). The ordinary prediction and reveal flow requires no provider credentials.

For backend development outside Docker, use Python 3.12 and install `requirements-backend.txt`. Build the site with `python -m scratch.vercel_build`, then run `python -m uvicorn integrated_app:app --host 127.0.0.1 --port 8000`.

## Tabletop reference pair

The default Live Inspection pair is freshly generated. The API also offers a fixed V3 tabletop fixture with case IDs `TABLETOP-V1-A` and `TABLETOP-V1-B`. Its camera, target, and obstacles stay fixed while the mirror angle changes. The [submission’s separate V4 tabletop protocol](../evidence/TEAM-HANDOFF.md#opening-tabletop-pair) uses carton movement in pair `0000`.

1. Initialize the fixed fixture with `POST /api/tasks/tabletop-pair`. Keep captures and predictions in the same deployment as those cases.
2. With operator access, download each case's printable template and nominal dimensions using
   `GET /api/v1/validation/tasks/{taskId}/fixture`. Print at actual size and check the scale bar.
3. Follow the [physical capture protocol](../evidence/DEMO.md#physical-camera-pair)
   for camera framing and provenance. For this V3 fixture, keep the camera, target, and obstacles
   fixed and rotate the mirror to the second template. Submit actual measurements to
   `POST /api/v1/validation/calibration` for each case.
4. Submit one original camera frame and observed visibility per case for the `setup`
   stage using `POST /api/v1/validation/tasks/{taskId}/observations`. Review the frames and
   approve authorized sanitized images with the existing capture approval endpoint.

The individual observations appear after both predictions are locked and revealed. They compare
observed visibility with the geometric prediction for that exact setup and show mismatches.
The fixed pair is a demonstration and does not contribute to frozen benchmark scores.

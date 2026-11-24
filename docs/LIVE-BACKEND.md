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

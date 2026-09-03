# Ingestion module (stub)

The cold-start solver from Sessions 1–3: turn a photo of the udhaar book,
a Tally export, or a CSV into draft customers + invoices.

Planned pieces (mirrors the Session 2 `ocr-ingest` flow):

- `ingestion.controller.ts` — `POST /ingestion` (upload → creates a `Document` in S3 + an `IngestionJob`)
- `ocr-ingest.processor.ts` — BullMQ worker: OCR + AI structuring → `IngestionJob.result` (status `NEEDS_REVIEW`)
- `ingestion.service.ts` — `confirm(jobId)` commits the reviewed rows to `Customer` + `Invoice`

Left as a stub so the reviewer sees the intended shape without scaffold bloat.
Build it exactly like the `reminders` module: a controller, a service that uses
`prisma.withTenant()`, and a `@Processor` worker that re-establishes tenant context
from the job payload.

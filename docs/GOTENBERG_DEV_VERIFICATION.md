# R-MARS — Gotenberg DEV Verification Report

Date: 2026-11-06 | Status: **PASSED** | Performed by: automated session (Phase 3B, Task B)

Scope: DEV environment only. Production Compose untouched. No source code changed.
No `.env.example` changed. No application server restarted.

---

## 1. Architecture correction carried forward

The production stack **already** defines Gotenberg correctly and was never modified:

| Location | Value |
|---|---|
| `docker-compose.prod.yml:31-32` | `api` waits on `gotenberg: condition: service_healthy` |
| `docker-compose.prod.yml:40` | `GOTENBERG_URL: http://gotenberg:3000` (container-internal) |
| `docker-compose.prod.yml:86-98` | `gotenberg` service, `gotenberg/gotenberg:8`, `--api-timeout=60s`, internal only, healthcheck |

The defect was **DEV-only**: `.env:9` set `GOTENBERG_URL=http://localhost:3000`, which is
the same port the Next.js dev server occupies on the host. The value also appears as the
silent fallback in `src/reports/gotenberg.client.ts:66`.

---

## 2. Host port inspection

Command: `Get-NetTCPConnection -State Listen | Group-Object LocalPort`

Relevant entries:

| Port | PID | Process |
|---|---|---|
| 3000 | 15228 | node (Next.js web dev server) |
| 3002 | — | **free** |
| 3100 | 21476 | node (NestJS API) |
| 5433 | 23280 | wslrelay (DEV PostgreSQL) |
| 5436 | 7836 | com.docker.backend (TEST PostgreSQL) |
| 8080 | 4616 | httpd |

**Host port 3002 confirmed available.**

---

## 3. Duplicate-container check

Command: `docker ps -a --filter "ancestor=gotenberg/gotenberg:8"`

Found one pre-existing container:

```
name=rmars-gotenberg  status=Exited (255) 13 days ago  ports=0.0.0.0:3000->3000/tcp
```

It was stopped and its host mapping (3000) now collides with the Next.js dev server.

**Decision:** rather than create a second Gotenberg container, the existing `rmars-gotenberg`
identity was reused and recreated with the correct `3002:3000` mapping. No duplicate
container was started.

```
docker rm rmars-gotenberg
docker run -d --name rmars-gotenberg -p 3002:3000 \
    gotenberg/gotenberg:8 gotenberg --api-timeout=60s
```

Verified state: `Up`, ports `0.0.0.0:3002->3000/tcp`.

---

## 4. Health verification — content type, not just status code

### Real Gotenberg (`http://localhost:3002/health`)

| Check | Value |
|---|---|
| Status | 200 |
| Content-Type | `application/json; charset=utf-8` |
| chromium | `up` |
| libreoffice | `up` |
| Body | `{"status":"up","details":{"chromium":{"status":"up",...},"libreoffice":{"status":"up",...}}}` |

### Next.js web server (`http://localhost:3000/health`) — the trap

| Check | Value |
|---|---|
| Status | **200** |
| Content-Type | `text/html; charset=utf-8` |

**This is the key finding.** The web server also answers HTTP 200 on `/health`. A check
based on status code alone would have concluded Gotenberg was running when it was not.
Any health check must assert `content-type` (and ideally parse the JSON body for the
`chromium` and `libreoffice` sub-statuses), not merely that the port responds.

The `libreoffice` engine being `up` is the one that matters for this application, because
`GotenbergClient.convertDocxToPdf()` posts to `/forms/libreoffice/convert`.

---

## 5. End-to-end conversion test

Tested against the exact endpoint the application uses, with the exact MIME type the code
sends (`src/reports/gotenberg.client.ts:56,72`).

```
curl -F "files=@<docx>;type=application/vnd.openxmlformats-officedocument.wordprocessingml.document" \
     http://localhost:3002/forms/libreoffice/convert
```

| Check | Value |
|---|---|
| HTTP status | 200 |
| Content-Type | `application/pdf` |
| Elapsed | 4.51 s |
| Output size | 949,339 bytes |
| Magic bytes | `37,80,68,70` = `%PDF` — valid |
| PDF version | `%PDF-1.7` |
| Page count | 15 (`/Count 15`) |
| `%%EOF` trailer | present |

The source DOCX (`R-MARS_REGION-I_LAMPUNG_21-Okt-2026_20-Nov-2026_v2.docx`, 7,978,561
bytes) was read only and was not modified.

### Endpoint attempts that failed (recorded for accuracy)

1. `Invoke-WebRequest -Form` — parameter does not exist in PowerShell 5.1.
2. `Invoke-WebRequest -InFile ... -ContentType "multipart/form-data"` — returned
   **415 Unsupported Media Type**; a bare multipart type without a boundary and without
   the `files` field name is not accepted.
3. `curl.exe -F "files=@..."` — **succeeded**. `curl` builds the correct multipart body
   with boundary and field name, matching the `FormData` construction in the TypeScript
   client. Any scripted verification should use `curl`, not PowerShell's web cmdlets.

---

## 6. State after this task

| Item | State |
|---|---|
| `rmars-gotenberg` container | **Running**, host `3002` → container `3000` |
| `/health` (3002) | 200, `application/json`, chromium + libreoffice up |
| DOCX→PDF conversion | Working, 4.5 s, valid 15-page PDF |
| `.env` `GOTENBERG_URL` | **Unchanged** — still `http://localhost:3000` |
| `.env.example` | **Unchanged** |
| `gotenberg.client.ts` | **Unchanged** |
| `docker-compose.prod.yml` | **Unchanged** |
| API / web server | **Not restarted** |

---

## 7. Blocker: `.env` was deliberately not changed

The task states `.env` may only be changed **after** the service endpoint is confirmed.
That confirmation is now complete, but changing `GOTENBERG_URL` in `.env` has a
consequence that requires a decision rather than a silent edit:

The API process reads `process.env.GOTENBERG_URL` **per request**
(`gotenberg.client.ts:65-67`), so a live reload would pick the value up on the next PDF
request. However, the running API was started with the old value, and I was instructed not
to restart any application server.

**Required change (not yet applied):**

```
GOTENBERG_URL=http://localhost:3002
```

This is a one-line `.env` edit. It does not require a code change. But it does mean the
API's next PDF conversion will target a different port, so it should be applied together
with a verification that a real report-generation request succeeds end-to-end.

**Recommended verification after the change:** generate a PDF through the application's own
endpoint (`POST /reports/{id}/files/{fileId}/pdf` or equivalent) rather than calling
Gotenberg directly, so the full code path is exercised.

---

## 8. Remaining DEV concerns

These were **not** in scope for this task and remain open:

1. `.env.example:5` still documents `GOTENBERG_URL=http://localhost:3000`. It should be
   changed to a non-colliding default so this failure is not reproduced on the next setup.
2. `src/reports/gotenberg.client.ts:66` silently falls back to `http://localhost:3000`.
   A missing `GOTENBERG_URL` currently causes the client to POST a DOCX to the web server,
   which returns HTML and produces a confusing downstream error. A loud failure at startup
   would be safer.
3. The DEV Gotenberg container is not covered by any Compose file, so it will not survive a
   Docker restart or a machine reboot. It is currently a standalone `docker run` container.
4. Host port 3001 is listed in the `.env` `WEB_ORIGIN` value. If the web dev server is ever
   moved to 3001, that would be the next collision. 3002 was chosen because it is currently
   unused and not referenced by any configuration.

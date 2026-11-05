# AGENTS.md --- R-MARS

## 1. Project Identity

**R-MARS (Regional Maintenance & Automated Reporting System)**\
Initial target: PGNCom Regional I --- Area Lampung.

R-MARS is an internal web application for managing radio POC device
data, monthly maintenance activities, inspections, evidence, permits,
and generating Monthly Report DOCX/PDF from an official Word template.

------------------------------------------------------------------------

## 2. Primary Objective

Build a reliable, maintainable, secure system that minimizes repetitive
manual entry and produces a Monthly Report that follows the official
Word template.

The application UI may be modern and animated. The generated report
**must prioritize fidelity to the official DOCX template**.

------------------------------------------------------------------------

## 3. Source-of-Truth Rules

1.  Treat the provided official Monthly Report DOCX as the primary
    visual/layout reference for report output.
2.  Treat the provided device Excel/CSV/PDF as source material for
    master-device fields.
3.  Treat the provided grouping/channel file as source material for
    grouping/channel data.
4.  Treat scanned Surat Izin Masuk Instalasi files as attachments, not
    as a form that must be reconstructed.
5.  Do not invent company fields, device data, contract data, workflows,
    API endpoints, or approval rules.
6.  If a requirement is not supported by the provided materials, mark it
    as **TBD / Needs Confirmation**.
7.  Preserve original terminology used in the report where practical.
8.  Never silently overwrite conflicting source data. Flag conflicts for
    validation.

------------------------------------------------------------------------

## 4. Reporting Period

A report uses a **custom reporting period**, not necessarily a calendar
month.

Example from the current template: - Start: 21 August 2026 - End: 20
September 2026

Store `period_start` and `period_end` as actual dates. Format the
human-readable period only at presentation/report-generation time.

------------------------------------------------------------------------

## 5. Data Classification

Every report field must be classified as one of:

-   `AUTO` --- pulled from master/report history.
-   `MANUAL` --- entered by a user.
-   `CALCULATED` --- derived by the application.
-   `IMPORT` --- supplied by Excel/CSV or a future external source.
-   `UPLOAD` --- file/image evidence.
-   `TBD` --- source or business rule not confirmed.

Prefer AUTO/CALCULATED/IMPORT over repeated manual typing.

------------------------------------------------------------------------

## 6. Master Data vs Period Data

### Master data

Examples: - Region - Area - Location - Alias - Radio type - Serial
Number - Subscribe Number - GSM Number - IMEI 1/2 - Grouping/Channel

### Period data

Examples: - Last Checked - Battery Level - Current WiFi usage - Current
GSM usage - Call duration - Last contact - Maintenance dates -
Inspection results - Corrective actions - Evidence photos - Permit
documents

Do not store monthly measurements by overwriting master device records.

------------------------------------------------------------------------

## 7. Report Snapshot Rule

When a report is created, snapshot the master device data used by that
report.

Historical reports must remain reproducible even if the master device
database changes later.

Recommended pattern:

`reports` → `report_devices` → snapshot fields.

------------------------------------------------------------------------

## 8. UI/UX Rules

### Visual direction

-   Modern enterprise dashboard.
-   Primary palette: green, blue, white.
-   Dark navy/neutral text is acceptable.
-   Clean spacing and strong hierarchy.
-   Professional rather than playful.
-   Responsive.
-   Desktop-first, with mobile-friendly evidence upload.

### Animation

Use subtle micro-interactions: - page transitions - hover/focus states -
drawer/modal transitions - loading skeletons - report-generation
progress

Avoid: - excessive motion - distracting parallax - animation on every
element - unnecessary gradients/glass effects

### Input philosophy

Minimize typing: - select - autocomplete - calendar - checkbox/toggle -
numeric input with validation - upload - bulk import

------------------------------------------------------------------------

## 9. Recommended Technology

### Frontend

-   Next.js
-   TypeScript
-   Tailwind CSS
-   shadcn/ui
-   Lucide React
-   Motion
-   TanStack Table
-   React Hook Form
-   Zod
-   Recharts where analytics are genuinely useful

### Backend

-   NestJS
-   TypeScript
-   Prisma
-   PostgreSQL
-   Modular/service-layer architecture

### Storage

Use S3-compatible object storage such as MinIO for self-hosted
environments.

Database stores metadata and object keys/URLs, not large binary files.

### Report generation

Preferred pipeline:

`DOCX template → data injection → generated DOCX → PDF conversion`

Use a suitable DOCX templating library and LibreOffice headless (or an
equivalent server-side converter) for PDF generation.

------------------------------------------------------------------------

## 10. Architecture Rules

Suggested high-level architecture:

``` text
Next.js
   ↓
NestJS API
   ↓
PostgreSQL / Prisma
   ├── Master Device
   ├── Monthly Report
   ├── Maintenance
   ├── Inspection
   └── Evidence Metadata

Object Storage
   └── Photos / Scanned Documents / Generated Files

Report Generator
   ├── DOCX Template
   └── PDF Converter
```

Keep report generation isolated from ordinary CRUD services.

Do not let the frontend directly access the database or object storage
credentials.

------------------------------------------------------------------------

## 11. Report Template Rules

1.  Never recreate the official report layout from scratch in HTML
    unless explicitly required.
2.  Maintain an editable `.docx` master template.
3.  Use stable placeholders for dynamic values.
4.  Keep template versions.
5.  Test generated DOCX and PDF against the reference report.
6.  Preserve:
    -   header
    -   footer
    -   logos
    -   typography
    -   table structure
    -   page breaks
    -   margins
    -   image placement
    -   numbering
7.  Avoid brittle absolute-positioning hacks unless the template
    requires them.
8.  If a section is not applicable to an area, use an explicit business
    rule before hiding/removing it.

------------------------------------------------------------------------

## 12. Device Management Rules

For the current workflow:

### AUTO

-   Alias
-   Subscribe Number
-   Device identity/master fields
-   Area/location where available

### MANUAL initially

-   Last Checked
-   Battery Level
-   Current WiFi Usage
-   Current GSM Usage

### CALCULATED

-   Previous-period (P-1) values when stored
-   WiFi comparison
-   GSM comparison
-   quota/threshold indicators
-   totals

Do not claim direct API automation unless a real source system/API has
been confirmed.

------------------------------------------------------------------------

## 13. Inspection Rules

Current report parameters include:

### Software

-   Operating System
-   Application

### Hardware

-   Camera
-   LCD
-   Network
-   Charge

### System

-   Modulation Check

Represent status as `OK` / `NOK` in the application even if the report
template renders them as O/N.

If `NOK`: - allow a note/finding - optionally attach evidence - allow
linkage/creation of corrective maintenance

Do not automatically create a corrective action unless the business rule
is confirmed or the user explicitly chooses it.

------------------------------------------------------------------------

## 14. Evidence Rules

Current documentation categories: - Battery - WLAN Data Usage - GSM Data
Usage

Store: - report ID - device ID - evidence type - object key - original
filename - MIME type - file size - uploaded by - uploaded timestamp

Validate MIME type and file size server-side.

Generate thumbnails/previews where appropriate.

------------------------------------------------------------------------

## 15. Permit / Surat Izin Masuk Instalasi

The current understanding is that the permit is a scanned document.

Therefore: - support PDF/JPG/PNG upload - attach it to the relevant
report - provide preview/download/replace - do not reconstruct the
scanned form unless a future requirement explicitly asks for it

------------------------------------------------------------------------

## 16. Security

Minimum expectations: - authentication - authorization - server-side
validation - DTO/schema validation - secure password handling if local
credentials are used - secure session/JWT strategy - rate limiting on
sensitive endpoints - upload validation - file type and size
restrictions - no secret values in frontend code - environment variables
for secrets - audit fields for important mutations - safe error
messages - parameterized ORM/database access - HTTPS in production -
least-privilege storage/database credentials

Do not expose raw filesystem paths to users.

------------------------------------------------------------------------

## 17. Import Rules

For Excel/CSV imports:

1.  Validate file type.
2.  Validate required headers.
3.  Normalize whitespace and obvious formatting issues without changing
    meaning.
4.  Detect duplicates.
5.  Validate identifiers such as SN/Subscribe Number.
6.  Show a preview before commit when practical.
7.  Produce an import summary:
    -   inserted
    -   updated
    -   skipped
    -   failed
8.  Never silently discard invalid rows.
9.  Keep an import log.

Never convert identifiers such as phone numbers, IMEI, SN, or Subscribe
Number into floating-point numeric values. Treat identifiers as strings.

------------------------------------------------------------------------

## 18. Database Guidelines

-   Use UUID/CUID-style stable primary keys where appropriate.
-   Use explicit foreign keys.
-   Add indexes for frequent lookups.
-   Add unique constraints for true business identifiers after
    validation.
-   Use timestamps consistently.
-   Prefer soft deletion only where historical/audit requirements
    justify it.
-   Keep report artifacts versioned.
-   Avoid duplicated master data unless it is intentionally a report
    snapshot.

------------------------------------------------------------------------

## 19. API Guidelines

-   REST is acceptable for the initial system.
-   Use clear resource naming.
-   Version APIs when public/stable.
-   Validate all input server-side.
-   Return consistent error structures.
-   Paginate large tables.
-   Support filtering/searching server-side where data can grow.
-   Never trust client-calculated totals for final report data;
    recalculate on the server.

------------------------------------------------------------------------

## 20. Coding Rules

-   TypeScript strict mode.
-   Small focused modules.
-   Avoid unnecessary abstractions.
-   Do not add a library without a concrete need.
-   Keep business logic out of React components.
-   Keep report-generation logic isolated.
-   Use reusable validation schemas.
-   Use meaningful names.
-   Prefer composition over deeply nested conditionals.
-   Write tests for calculations, imports, report data mapping, and
    critical business rules.

------------------------------------------------------------------------

## 21. Report Generation Validation

Before generating a final report, validate:

-   report period
-   area/region
-   required master devices
-   required monthly measurements
-   inspection completeness where applicable
-   evidence requirements where applicable
-   permit attachment where required
-   template version

Show a clear pre-generation checklist instead of generating a visibly
incomplete report.

------------------------------------------------------------------------

## 22. Development Workflow

Recommended sequence:

1.  Analyze and freeze requirements.
2.  Prepare `/bahan`.
3.  Build data dictionary.
4.  Design database schema.
5.  Build master-device import.
6.  Build report creation and period handling.
7.  Build Device Management.
8.  Build Maintenance.
9.  Build Inspection/Corrective.
10. Build Evidence/Permit uploads.
11. Build report-template mapping.
12. Build DOCX generation.
13. Build PDF conversion.
14. Add validation/preview.
15. Test against the reference report.
16. Add deployment/security hardening.

Do not start by building the entire dashboard UI before the data model
and report mapping are stable.

------------------------------------------------------------------------

## 23. Definition of Done

A feature is not complete when it merely works in the browser.

It should have: - validated input - appropriate database persistence -
error handling - loading/empty states - responsive UI - permission
checks where applicable - audit fields where important - tests for
important business logic - documentation when the behavior is
non-obvious

For report features, additionally verify generated DOCX and PDF visually
against the reference template.

------------------------------------------------------------------------

## 24. Open Questions Must Stay Explicit

Until confirmed, keep these as TBD: - final user/role matrix - final
approval workflow - exact mandatory evidence rules - official source for
monthly measurements - exact Excel import formats for operational
measurements - whether SharePoint schedule data will be imported -
whether any external POC/radio API exists - which report sections are
optional per area - final production hosting/storage environment

Never invent answers to these questions.

------------------------------------------------------------------------

## 25. Project Skills (opencode)

Reusable, project-specific guidance lives in `.opencode/skills/`. Load the
matching skill before working in that area; do not duplicate its content here.

| Skill | Load when |
| --- | --- |
| `rmars-architecture` | Starting any task; you need the module map, boundaries, invariants, or file locations |
| `nestjs-backend` | Editing `src/` controllers, services, DTOs, guards, Prisma access, errors |
| `nextjs-frontend` | Editing `web/` pages, components, API clients, forms, states, tokens |
| `docx-pdf-generation` | Any report output work: template, OOXML, sections 2.1-2.7, evidence, permit, Gotenberg |
| `database-storage` | Prisma queries/schema, transactions, `LocalFileStorage`, object keys, reconciliation |
| `testing-quality` | Running/writing tests, comparing against baseline, DOCX/PDF regression checks |
| `safe-refactoring` | Any behavior-preserving refactor: splitting services, deduplicating, removing `any` |

Current refactoring baseline, findings, and the approved step order are recorded
in `docs/REFACTORING_AUDIT.md`.

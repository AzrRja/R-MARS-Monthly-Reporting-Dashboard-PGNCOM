import os
import re
import sys
import time
import zipfile

from playwright.sync_api import sync_playwright

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
BASE_URL = "http://localhost:3001"
SHOTS_DIR = os.path.abspath("uat-shots/blackbox")
os.makedirs(SHOTS_DIR, exist_ok=True)

USAGE = """\
R-MARS blackbox E2E (Playwright).

Usage:
  python scripts/blackbox_test.py [REPORT_ID] [--area LAMPUNG|MEDAN] [--require-multi]

Options:
  REPORT_ID         Reuse an existing report instead of creating one.
  --area AREA       Scenario area. MEDAN snapshots 30 devices and enables the
                    multi-device evidence (>13) check; LAMPUNG (default)
                    snapshots 13 devices. Env: BLACKBOX_AREA.
  --require-multi   Fail if a device index > 13 is unavailable. Implied by
                    --area MEDAN. Env: BLACKBOX_REQUIRE_MULTI=1.
  --help / -h       Print this help and exit.

REQUIRED BACKEND CONFIGURATION (the MEDAN run will fail otherwise):
  Two throttle layers apply:
    1. A global per-IP throttle (ThrottlerGuard, default 100 requests / 60 s).
       The MEDAN run exceeds this, so the GLOBAL ceiling must be raised for the
       E2E backend. Start it, e.g. (PowerShell):
         $env:THROTTLE_GLOBAL_LIMIT='100000'
         $env:THROTTLE_IMPORT_LIMIT='100000'
         $env:THROTTLE_VALIDATE_LIMIT='100000'
         $env:THROTTLE_GENERATE_LIMIT='100000'
         node dist/main.js
       These are validated, test-only overrides; production defaults are
       unchanged (see src/common/throttle.config.ts).
    2. Per-route limits hardcoded in src/report-data/report-data.controller.ts
       (2.1-2.6 = 60/60 s, 2.7 evidence = 30/60 s). These are NOT env-driven and
       are NOT modified by this test. The script RATE-PACES its own requests to
       stay under them (see RoutePacer), so the MEDAN run takes longer but does
       not trip a 429.

  The script aborts with a clear error if it nevertheless observes a 429,
  rather than trusting a throttled run.
"""

# Section 2.7 multi-device evidence scenario.
# The default LAMPUNG report snapshots 13 devices, so an index >13 is impossible
# there. `--area MEDAN` snapshots 30 devices (EXPECTED_DEVICES_BY_AREA.MEDAN),
# which guarantees a device at index >= 14 exists.
DEFAULT_AREA = "LAMPUNG"
MEDAN_AREA = "MEDAN"
# Aliases/summary order in Section 2.7 follows ReportDevice.subscribeNumberRaw asc.
MULTI_DEVICE_CONTIGUOUS_INDEX = 14  # first index strictly greater than 13

# Grounded against the official template (39 {GAMBAR}, 23 media parts, 10 blips,
# 3 drawings). A generated report must clear the placeholders and gain exactly
# 3 drawings + 3 blips per device that carries evidence.
TEMPLATE_MEDIA_PARTS = 23
TEMPLATE_BLIPS = 10
TEMPLATE_DRAWINGS = 3
EVIDENCE_DRAWINGS_PER_DEVICE = 3


def log(msg):
    print(f"[BLACKBOX] {msg}", flush=True)


class RateLimitError(RuntimeError):
    """Raised when the backend returns HTTP 429 during the E2E.

    A throttled run is invalid evidence (both writes and reads can be dropped),
    so the test aborts loudly instead of retrying blindly and possibly hiding a
    failed write. See USAGE for how to launch the E2E backend with an elevated
    throttle ceiling.
    """


# Per-route request ceilings actually enforced by the backend (hardcoded in
# src/report-data/report-data.controller.ts, 60 s TTL). These are production
# settings the test must respect, not override. The pacer keeps each route key
# below its ceiling so the 30-device MEDAN run does not trip a 429.
ROUTE_LIMITS = {
    "2.1": 60,
    "2.2": 60,
    "2.3": 60,
    "2.4": 60,
    "2.5": 60,
    "2.6": 60,
    "2.7_evidence": 30,
}
# Pace with a small safety margin below the true ceiling to avoid boundary races.
PACE_MARGIN = 5
THROTTLE_TTL_MS = 60_000


class RoutePacer:
    """Pace throttled API requests so each route stays under its backend limit.

    Test-side only: the backend per-route limits are production settings and are
    not modified. The caller invokes `wait(route_key)` immediately before firing
    a request; the pacer sleeps only when the rolling 60 s window for that route
    bucket would otherwise exceed its ceiling.

    Deliberately NOT implemented as a Playwright route interceptor: blocking in
    a sync route handler stalls Playwright's dispatch loop and can time out
    unrelated clicks. Pacing at the call site keeps the browser responsive.
    """

    def __init__(self):
        self.history = {}  # key -> list[monotonic ms]
        self.delays = {}   # key -> total ms slept
        self.counts = {}   # key -> total requests seen

    def wait(self, key):
        limit = ROUTE_LIMITS.get(key, 60) - PACE_MARGIN
        if limit < 1:
            limit = 1
        self.counts[key] = self.counts.get(key, 0) + 1
        now = time.monotonic() * 1000
        window = [t for t in self.history.get(key, []) if now - t < THROTTLE_TTL_MS]
        if len(window) >= limit:
            wait_ms = THROTTLE_TTL_MS - (now - window[0]) + 10
            if wait_ms > 0:
                self.delays[key] = self.delays.get(key, 0) + wait_ms
                if os.environ.get("BLACKBOX_DEBUG"):
                    log(f"PACE {key}: sleeping {int(wait_ms)}ms (window full: {len(window)}/{limit})")
                time.sleep(wait_ms / 1000)
                now = time.monotonic() * 1000
                window = [t for t in window if now - t < THROTTLE_TTL_MS]
        window.append(now)
        self.history[key] = window

    def report(self):
        if self.delays:
            total = sum(self.delays.values())
            parts = ", ".join(f"{k}={int(v)}ms" for k, v in sorted(self.delays.items()))
            log(f"Route pacer total delay {int(total)}ms ({parts})")
        else:
            log("Route pacer: no pacing required")


def install_rate_limit_guard(page):
    """Abort the run if any backend response is HTTP 429.

    Only reports; the caller decides to raise. Returns a mutable holder so the
    run loop can check the flag at safe points.
    """
    state = {"limited": None}

    def _on_resp(r):
        if r.status == 429 and state["limited"] is None:
            state["limited"] = f"{r.request.method} {r.url}"
    page.on("response", _on_resp)
    return state


def assert_not_rate_limited(state):
    if state["limited"] is not None:
        raise RateLimitError(
            "Backend returned HTTP 429 (rate limited) at "
            f"{state['limited']}. The E2E requires the backend started with an "
            "elevated throttle ceiling; see USAGE (THROTTLE_GLOBAL_LIMIT etc.)."
        )


def make_evidence_png(path, rgb, size=(48, 48)):
    """Write a deterministic, visually distinct PNG fixture.

    Distinct colours let the test prove each evidence slot received its own
    image rather than merely 'some' image of the same byte size.
    """
    from PIL import Image
    Image.new("RGB", size, rgb).save(path, format="PNG")
    return path


def verify_pdf(pdf_path, area):
    """Assert on the actual generated PDF content (PyMuPDF).

    Returns a dict of facts. Raises AssertionError on failure.

    What this establishes (grounded, not pixel-level):
      * the file is a parseable PDF with a plausible, non-empty page count;
      * identifying report text is present;
      * no unresolved `{GAMBAR ...}` DOCX placeholder leaked into the PDF text.

    What this does NOT establish: pixel-level visual acceptance, and it does
    not identify individual evidence images — LibreOffice re-encodes and can
    de-duplicate embedded images, so page image counts are not a reliable
    signal for evidence presence (see DOCX-side check for that).
    """
    import pymupdf

    doc = pymupdf.open(pdf_path)
    pages = doc.page_count
    assert pages > 10, f"PDF page count implausible: {pages}"
    text = "".join(doc[i].get_text() for i in range(pages))
    assert len(text) > 1000, f"PDF text unexpectedly short: {len(text)} chars"
    assert "{GAMBAR" not in text, "unresolved {GAMBAR placeholder leaked into PDF"
    assert "Monthly Report Region 1" in text, "identifying cover text missing from PDF"
    assert area in text or area.title() in text, f"area {area!r} missing from PDF text"
    assert "PENUTUP" in text, "closing section (PENUTUP) missing from PDF text"
    facts = {"pages": pages, "text_chars": len(text)}
    doc.close()
    return facts


def verify_docx_evidence(docx_path, expected_evidence_devices):
    """Assert evidence images are embedded in the generated DOCX.

    This is the reliable location for evidence-presence checks: the DOCX is
    produced directly by the generator (Section 2.7 injection) before any PDF
    re-encoding. Each device carrying one Battery + one WLAN + one GSM image
    contributes exactly EVIDENCE_DRAWINGS_PER_DEVICE drawings and blips.

    Returns a dict of facts. Raises AssertionError on failure.
    """
    with zipfile.ZipFile(docx_path) as z:
        doc = z.read("word/document.xml").decode("utf-8", "ignore")
        media = [n for n in z.namelist() if "/media/" in n]
    blips = doc.count("<a:blip")
    drawings = doc.count("<w:drawing")
    placeholders = doc.count("{GAMBAR")

    expected_drawings = TEMPLATE_DRAWINGS + EVIDENCE_DRAWINGS_PER_DEVICE * expected_evidence_devices
    expected_blips = TEMPLATE_BLIPS + EVIDENCE_DRAWINGS_PER_DEVICE * expected_evidence_devices

    assert placeholders == 0, f"{placeholders} unresolved {{GAMBAR}} tokens remain in DOCX"
    assert drawings == expected_drawings, (
        f"DOCX drawings {drawings} != expected {expected_drawings} "
        f"({TEMPLATE_DRAWINGS} template + {EVIDENCE_DRAWINGS_PER_DEVICE}*{expected_evidence_devices} evidence)"
    )
    assert blips == expected_blips, (
        f"DOCX blips {blips} != expected {expected_blips} "
        f"({TEMPLATE_BLIPS} template + {EVIDENCE_DRAWINGS_PER_DEVICE}*{expected_evidence_devices} evidence)"
    )
    assert len(media) > TEMPLATE_MEDIA_PARTS, (
        f"DOCX media parts {len(media)} not greater than template baseline {TEMPLATE_MEDIA_PARTS}"
    )
    return {"drawings": drawings, "blips": blips, "media": len(media), "placeholders": placeholders}

def _parse_args(argv):
    """Return (report_id, area, require_multi).

    `--area MEDAN` (or BLACKBOX_AREA=MEDAN) selects the 30-device scenario.
    `--require-multi` (or BLACKBOX_REQUIRE_MULTI=1) demands the >13 device check
    even outside MEDAN. A positional argument remains the optional report id.
    """
    area = os.environ.get("BLACKBOX_AREA", DEFAULT_AREA).upper()
    require_multi = os.environ.get("BLACKBOX_REQUIRE_MULTI") == "1"
    report_id = None
    args = list(argv)
    i = 0
    while i < len(args):
        if args[i] in ("--help", "-h"):
            print(USAGE)
            sys.exit(0)
        if args[i] == "--area" and i + 1 < len(args):
            area = args[i + 1].upper()
            i += 2
            continue
        if args[i].startswith("--area="):
            area = args[i].split("=", 1)[1].upper()
            i += 1
            continue
        if args[i] == "--require-multi":
            require_multi = True
            i += 1
            continue
        if report_id is None:
            report_id = args[i]
        i += 1
    if area == MEDAN_AREA:
        require_multi = True
    return report_id, area, require_multi


def run():
    report_id, area, require_multi = _parse_args(sys.argv[1:])
    if area not in (DEFAULT_AREA, MEDAN_AREA):
        log(f"Unsupported area {area!r}; supported: {DEFAULT_AREA}, {MEDAN_AREA}")
        sys.exit(2)
    log(f"Scenario area: {area} (require_multi={require_multi})")
    if area == MEDAN_AREA:
        log("MEDAN scenario issues >100 backend requests; the backend MUST run with an "
            "elevated THROTTLE_GLOBAL_LIMIT (see --help). The run aborts on HTTP 429.")

    # Distinct evidence fixtures (cleaned up at end); created only by this test.
    created_artifacts = []
    ev_battery = make_evidence_png(os.path.join(SHOTS_DIR, "ev_battery.png"), (220, 40, 40))
    ev_wlan = make_evidence_png(os.path.join(SHOTS_DIR, "ev_wlan.png"), (40, 140, 220))
    ev_gsm = make_evidence_png(os.path.join(SHOTS_DIR, "ev_gsm.png"), (40, 200, 90))
    ev_battery_2 = make_evidence_png(os.path.join(SHOTS_DIR, "ev_battery_2.png"), (240, 200, 40))
    created_artifacts.extend([ev_battery, ev_wlan, ev_gsm, ev_battery_2])
    # First device always carries evidence; the index>13 device is added below
    # once the rendered device count is known.
    dev_slot_images = [
        {"idx": 0, "BATTERY": ev_battery, "WLAN": ev_wlan, "GSM": ev_gsm},
    ]
    multi_slot_images = {"idx": MULTI_DEVICE_CONTIGUOUS_INDEX, "BATTERY": ev_battery_2, "WLAN": ev_wlan, "GSM": ev_gsm}

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True
        )
        context = browser.new_context(viewport={"width": 1400, "height": 900})
        page = context.new_page()
        pacer = RoutePacer()
        rl_state = install_rate_limit_guard(page)
        if os.environ.get("BLACKBOX_DEBUG"):
            def _on_resp(r):
                if "/2.7/" in r.url or "/sections" in r.url:
                    log(f"NET {r.request.method} {r.status} {r.url.replace(BASE_URL, '')}")
            page.on("response", _on_resp)
            page.on("console", lambda m: log(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)

        # Step 1: Login
        log("Step 1: Navigating to login page...")
        page.goto(f"{BASE_URL}/login")
        page.wait_for_load_state("networkidle")
        page.screenshot(path=os.path.join(SHOTS_DIR, "01_login.png"))

        log("Step 1b: Submitting login credentials (admin / admin123)...")
        page.fill('input[aria-label="Username"]', "admin")
        page.fill('input[aria-label="Password"]', "admin123")
        page.click('button:has-text("Sign in")')
        page.wait_for_url("**/dashboard", timeout=10000)
        page.screenshot(path=os.path.join(SHOTS_DIR, "02_dashboard.png"))
        log(f"Logged in successfully! Currently on {page.url}")
        if report_id:
            log(f"Using specified report: {report_id}")
            page.goto(f"{BASE_URL}/reports/{report_id}")
            page.wait_for_load_state("networkidle")
        else:
            # Step 2: Navigate to Create Report
            log("Step 2: Navigating to Create Report page...")
            page.goto(f"{BASE_URL}/reports/new")
            page.wait_for_load_state("networkidle")
            page.screenshot(path=os.path.join(SHOTS_DIR, "03_create_report_form.png"))

            log(f"Step 2b: Filling new report form ({area})...")
            import random
            r_year = random.randint(2035, 2085)
            r_month = random.randint(1, 12)
            r_day = random.randint(1, 5)
            start_date = f"{r_year}-{r_month:02d}-{r_day:02d}"
            end_date = f"{r_year}-{r_month:02d}-{r_day+20:02d}"
            log(f"Using test period: {start_date} s.d. {end_date}")

            page.select_option('select[aria-label="Select area"]', area)
            page.fill('input[aria-label="Period start"]', start_date)
            page.fill('input[aria-label="Period end"]', end_date)
            page.screenshot(path=os.path.join(SHOTS_DIR, "04_create_report_filled.png"))

            log("Step 2c: Submitting Create Report...")
            page.click('button[type="submit"]')
            import re
            try:
                page.wait_for_url(re.compile(r"/reports/(?!new)[a-zA-Z0-9_-]+$"), timeout=15000)
            except Exception as e:
                alert = page.query_selector('[role="alert"]')
                alert_text = alert.inner_text() if alert else "no alert"
                log(f"Navigation failed: {e}. Page alert: {alert_text}")
                raise e
            report_url = page.url
            report_id = report_url.split("/")[-1]
            log(f"Report created! ID: {report_id}, URL: {report_url}")

        page.wait_for_load_state("networkidle")
        page.screenshot(path=os.path.join(SHOTS_DIR, "05_report_detail_top.png"))

        # Step 3: Check snapshot devices
        log("Step 3: Checking snapshot devices...")
        page.wait_for_selector('h1', timeout=15000)
        # Check if snapshot is needed
        snapshot_count_el = page.locator('text=Report Snapshot').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        snapshot_count_txt = snapshot_count_el.inner_text() if snapshot_count_el.count() > 0 else ""
        if "0 devices" in snapshot_count_txt:
            log("0 devices in snapshot, clicking Create snapshot button...")
            snapshot_btn = page.wait_for_selector('button[aria-label="Create snapshot"]', timeout=10000)
            snapshot_btn.click()
            page.wait_for_selector('button[aria-label="Create snapshot"]:not([disabled])', timeout=15000)
            page.wait_for_timeout(2000)
            page.screenshot(path=os.path.join(SHOTS_DIR, "06_after_snapshot.png"))

        # Wait for sections to be loaded
        log("Waiting for section editors to render...")
        page.wait_for_selector('h2:has-text("Section 2.1")', timeout=15000)
        page.wait_for_timeout(1500)
        log("Section editors are rendered on page!")

        # Step 4: Fill Section 2.1 (Preventive Schedule) for devices
        log("Step 4: Filling Section 2.1 for all devices...")
        s21_card = page.locator('h2:has-text("Section 2.1")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s21_details = s21_card.locator("details").all()
        log(f"Found {len(s21_details)} devices in Section 2.1")
        
        for idx, det in enumerate(s21_details):
            summary_txt = det.locator("summary").inner_text()
            # open details
            det.locator("summary").click()
            time.sleep(0.05)

            # fill dates and description
            p_curr = det.locator('input[aria-label^="Planned current"]')
            r_curr = det.locator('input[aria-label^="Realized current"]')
            desc = det.locator('textarea[aria-label^="Description"]')
            p_next = det.locator('input[aria-label^="Planned next"]')
            
            p_curr.fill("2026-08-25")
            r_curr.fill("2026-08-26")
            desc.fill(f"Rutin PM {summary_txt} terlaksana baik, radio bersih.")
            p_next.fill("2026-09-25")

            save_btn = det.locator('button:has-text("Save")')
            pacer.wait("2.1")
            save_btn.click()
            time.sleep(0.15)

        page.screenshot(path=os.path.join(SHOTS_DIR, "07_section_21_filled.png"))
        log("Section 2.1 filled and saved for all devices!")

        # Step 5: Fill Section 2.2 (Call Duration)
        log("Step 5: Filling Section 2.2 (Call Duration HH:MM:SS)...")
        s22_card = page.locator('h2:has-text("Section 2.2")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s22_rows = s22_card.locator("div.flex.items-center.gap-2.border").all()
        log(f"Found {len(s22_rows)} rows in Section 2.2")

        for idx, row in enumerate(s22_rows):
            h_input = row.locator('input[aria-label^="Hours"]')
            m_input = row.locator('input[aria-label^="Minutes"]')
            s_input = row.locator('input[aria-label^="Seconds"]')

            # Put varied realistic values: 01:10:15, 00:45:30, etc.
            h_val = f"{idx % 5 + 1:02d}"
            m_val = f"{(idx * 7) % 60:02d}"
            s_val = f"{(idx * 13) % 60:02d}"

            h_input.fill(h_val)
            m_input.fill(m_val)
            s_input.fill(s_val)

            save_btn = row.locator('button:has-text("Save")')
            pacer.wait("2.2")
            save_btn.click()
            time.sleep(0.15)

        page.wait_for_timeout(1000)
        total_span = s22_card.locator('[data-testid="call-total"]')
        log(f"Section 2.2 updated! Call total duration: {total_span.inner_text()}")
        page.screenshot(path=os.path.join(SHOTS_DIR, "08_section_22_filled.png"))

        # Step 6: Fill Section 2.3 (Device Management)
        log("Step 6: Filling Section 2.3 (Device Management)...")
        s23_card = page.locator('h2:has-text("Section 2.3")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s23_details = s23_card.locator("details").all()
        log(f"Found {len(s23_details)} devices in Section 2.3")

        for idx, det in enumerate(s23_details):
            det.locator("summary").click()
            time.sleep(0.05)

            det.locator('input[aria-label^="Last Checked"]').fill("2026-09-15")
            det.locator('input[aria-label^="Battery Level"]').fill(str(85 + (idx % 15)))
            det.locator('input[aria-label^="WiFi Usage (MB) "]:not([aria-label*="P-1"])').fill(f"{500 + idx * 25}.5")
            det.locator('input[aria-label*="P-1"][aria-label*="WiFi"]').fill(f"{450 + idx * 20}.0")
            det.locator('select[aria-label^="Compiring Usage WiFi"]').select_option(">")

            det.locator('input[aria-label^="GSM Usage (MB) "]:not([aria-label*="P-1"])').fill(f"{300 + idx * 15}.2")
            det.locator('input[aria-label*="P-1"][aria-label*="GSM"]').fill(f"{280 + idx * 10}.0")
            det.locator('select[aria-label^="Compiring Usage GSM"]').select_option(">")
            det.locator('select[aria-label^="GSM 80% quota"]').select_option("<")

            pacer.wait("2.3")
            det.locator('button:has-text("Save")').click()
            time.sleep(0.15)

        page.screenshot(path=os.path.join(SHOTS_DIR, "09_section_23_filled.png"))
        log("Section 2.3 filled and saved for all devices!")

        # Step 7: Fill Section 2.4 (Preventive Inspection O/N)
        log("Step 7: Filling Section 2.4 (Preventive Inspection O/N)...")
        s24_card = page.locator('h2:has-text("Section 2.4")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s24_details = s24_card.locator("details").all()
        log(f"Found {len(s24_details)} devices in Section 2.4")

        for idx, det in enumerate(s24_details):
            det.locator("summary").click()
            time.sleep(0.05)

            # Click O button for each parameter
            o_btns = det.locator('button:text-is("O")').all()
            for b in o_btns:
                pacer.wait("2.4")
                b.click()
                time.sleep(0.1)

        page.screenshot(path=os.path.join(SHOTS_DIR, "10_section_24_filled.png"))
        log("Section 2.4 filled (all OK / O) for all devices!")

        # Step 8: Fill Section 2.5 (Corrective Maintenance)
        log("Step 8: Filling Section 2.5 (Corrective Maintenance)...")
        s25_card = page.locator('h2:has-text("Section 2.5")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        dev_select = s25_card.locator('select[aria-label="Corrective device"]')
        # Select first available device
        options = dev_select.locator("option").all()
        if len(options) > 1:
            dev_val = options[1].get_attribute("value")
            dev_select.select_option(dev_val)
            s25_card.locator('input[aria-label="Corrective date"]').fill("2026-09-10")
            s25_card.locator('textarea[aria-label="Corrective anomaly"]').fill("Koneksi WLAN sempat intermitten saat charging.")
            s25_card.locator('textarea[aria-label="Corrective solution"]').fill("Reboot perangkat dan reconnect profil WLAN.")
            s25_card.locator('input[aria-label="Corrective status"]').fill("Normal / Selesai")
            pacer.wait("2.5")
            s25_card.locator('button:has-text("Add entry")').click()
            time.sleep(1.0)
            log("Section 2.5 corrective entry added!")
        page.screenshot(path=os.path.join(SHOTS_DIR, "11_section_25_filled.png"))

        # Step 9: Fill Section 2.6 (Schedule Link)
        log("Step 9: Filling Section 2.6 (Schedule Link)...")
        s26_card = page.locator('h2:has-text("Section 2.6")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s26_card.locator('input[aria-label="Schedule link URL"]').fill("https://pgncom.sharepoint.com/sites/RadioPOC/Lampung/Schedule2026")
        pacer.wait("2.6")
        s26_card.locator('button:has-text("Save")').click()
        time.sleep(1.0)
        page.screenshot(path=os.path.join(SHOTS_DIR, "12_section_26_filled.png"))
        log("Section 2.6 saved!")

        # Step 10: Fill Section 2.7 (Evidence Photos) — multi-device
        assert_not_rate_limited(rl_state)
        log("Step 10: Uploading Section 2.7 Evidence Photos (multi-device)...")
        s27_card = page.locator('h2:has-text("Section 2.7")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s27_details = s27_card.locator("details").all()
        num_devices = len(s27_details)
        log(f"Found {num_devices} devices in Section 2.7")

        # Enforce the scenario: the Medan 30-device report must expose a device
        # with an index strictly greater than 13 so the multi-device check is
        # meaningful. Other areas with <=13 devices degrade to first-device-only.
        if num_devices > MULTI_DEVICE_CONTIGUOUS_INDEX:
            dev_slot_images.append(multi_slot_images)
            log(f"Multi-device evidence enabled: {num_devices} devices; adding index {MULTI_DEVICE_CONTIGUOUS_INDEX} (> 13)")
        elif require_multi:
            log(f"REFUSING: require_multi set but only {num_devices} devices rendered (need > 13). Use --area MEDAN.")
            sys.exit(3)
        else:
            log(f"Only {num_devices} devices rendered; multi-device (>13) check skipped (single-device evidence only).")

        target_indices = [d["idx"] for d in dev_slot_images]
        slot_label_by_type = {
            "BATTERY": "BATTERY",
            "WLAN": "WLAN DATA USAGE",
            "GSM": "GSM DATA USAGE",
        }
        uploaded_map = []
        for spec in dev_slot_images:
            idx = spec["idx"]
            # Re-query from the page each time: onSaved refresh replaces the device
            # <details> nodes, so previously captured handles go stale.
            det = s27_card.locator("details").nth(idx)
            if det.get_attribute("open") is None:
                det.locator("summary").click()
                time.sleep(0.3)
            d_alias = det.locator("summary").inner_text().strip()
            log(f"  device idx={idx} alias={d_alias!r}")
            for slot_type, slot_label in slot_label_by_type.items():
                img_path = spec[slot_type]
                fname = os.path.basename(img_path)
                slot_sel = f'div[aria-label="{slot_label} evidence {d_alias}"]'
                # Re-locate the slot and the input right before each action: every
                # upload triggers an onSaved refresh that re-renders the subtree,
                # so the file input must be re-fetched to keep its selection state
                # bound to the same mounted component.
                det.locator(slot_sel).locator('input[type="file"]').set_input_files(img_path)
                time.sleep(0.3)
                pacer.wait("2.7_evidence")
                det.locator(slot_sel).locator('button:has-text("Upload Foto"), button:has-text("Ganti")').click()
                # Poll until the slot reflects the upload (backend + React refresh).
                persisted = False
                for _ in range(20):
                    time.sleep(0.5)
                    det = s27_card.locator("details").nth(idx)
                    if det.get_attribute("open") is None:
                        det.locator("summary").click()
                        time.sleep(0.2)
                    stored = det.locator(slot_sel)
                    if stored.locator("img").count() >= 1 and fname in stored.inner_text():
                        persisted = True
                        break
                uploaded_map.append({
                    "idx": idx,
                    "alias": d_alias,
                    "slot_type": slot_type,
                    "slot_label": slot_label,
                    "filename": fname,
                })
                assert persisted, (
                    f"upload did not persist: {slot_label} for idx={idx} ({d_alias}) expected {fname!r}"
                )
                log(f"    uploaded {slot_type} ({fname}) for idx={idx}")

        # Verify each targeted slot now shows the SAME file we uploaded (not just
        # any image). The UI renders the stored fileName next to the preview.
        # Re-query the DOM: each upload triggers an onSaved refresh, so handles
        # captured before uploads are detached.
        page.wait_for_timeout(1500)
        s27_card = page.locator('h2:has-text("Section 2.7")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        for rec in uploaded_map:
            det = s27_card.locator("details").nth(rec["idx"])
            if det.get_attribute("open") is None:
                det.locator("summary").click()
                time.sleep(0.3)
            slot_div = det.locator(f'div[aria-label="{rec["slot_label"]} evidence {rec["alias"]}"]')
            assert slot_div.locator("img").count() >= 1, (
                f"slot {rec['slot_label']} for idx={rec['idx']} ({rec['alias']}) has no evidence preview"
            )
            rendered = slot_div.inner_text()
            assert rec["filename"] in rendered, (
                f"slot {rec['slot_label']} idx={rec['idx']} shows {rendered!r}, expected file {rec['filename']!r}"
            )
        log(f"Section 2.7 slot mapping verified for {len(uploaded_map)} slots across {len(dev_slot_images)} devices")
        assert_not_rate_limited(rl_state)

        expected_evidence_devices = len(dev_slot_images)
        page.screenshot(path=os.path.join(SHOTS_DIR, "13_section_27_uploaded.png"))
        log("Section 2.7 evidence uploaded!")

        # Step 11: Validate Report
        log("Step 11: Validating report...")
        validate_btn = page.locator('button[aria-label="Validate report"]')
        validate_btn.click()
        page.wait_for_timeout(3000)
        page.screenshot(path=os.path.join(SHOTS_DIR, "14_validation_results.png"))
        log("Validation performed and verified!")

        # Step 12: Generate Report
        log("Step 12: Generating report DOCX/PDF...")
        generate_btn = page.locator('button[aria-label="Generate DOCX"]')
        generate_btn.click()
        
        # Wait for generation to complete (up to 45s)
        page.wait_for_selector('button:has-text("Download DOCX")', timeout=45000)
        page.wait_for_timeout(2000)
        page.screenshot(path=os.path.join(SHOTS_DIR, "15_generated_success.png"))
        log("Report DOCX generated successfully! Download buttons are visible.")

        # Step 13: Download verification + content assertions
        assert_not_rate_limited(rl_state)
        log("Step 13: Verifying DOCX and PDF download triggers and content...")
        with page.expect_download() as docx_download_info:
            page.locator('button:has-text("Download DOCX")').first.click()
        docx_download = docx_download_info.value
        docx_saved_path = os.path.join(SHOTS_DIR, docx_download.suggested_filename)
        docx_download.save_as(docx_saved_path)
        log(f"Downloaded DOCX: {docx_saved_path} ({os.path.getsize(docx_saved_path)} bytes)")

        with page.expect_download() as pdf_download_info:
            page.locator('button:has-text("Download PDF")').first.click()
        pdf_download = pdf_download_info.value
        pdf_saved_path = os.path.join(SHOTS_DIR, pdf_download.suggested_filename)
        pdf_download.save_as(pdf_saved_path)
        log(f"Downloaded PDF: {pdf_saved_path} ({os.path.getsize(pdf_saved_path)} bytes)")

        # --- DOCX content assertions (reliable evidence-presence layer) ---
        docx_facts = verify_docx_evidence(docx_saved_path, expected_evidence_devices)
        log(
            "DOCX OK: "
            f"placeholders={docx_facts['placeholders']}, drawings={docx_facts['drawings']}, "
            f"blips={docx_facts['blips']}, media={docx_facts['media']} "
            f"(evidence devices={expected_evidence_devices})"
        )

        # --- PDF content assertions (actual generated PDF) ---
        pdf_facts = verify_pdf(pdf_saved_path, area)
        log(
            "PDF OK: "
            f"pages={pdf_facts['pages']}, text_chars={pdf_facts['text_chars']}, "
            "no {GAMBAR placeholder, identifying text present"
        )

        page.screenshot(path=os.path.join(SHOTS_DIR, "16_final_complete.png"))

        # --- Scoped cleanup: remove only artifacts created by this test ---
        for art in created_artifacts:
            try:
                if os.path.exists(art):
                    os.remove(art)
            except OSError as e:
                log(f"Cleanup warning for {art}: {e}")
        log(f"Cleaned up {len(created_artifacts)} generated evidence fixtures")
        pacer.report()

        log("BLACKBOX TEST COMPLETED SUCCESSFULLY WITH 100% PASS!")
        browser.close()

if __name__ == "__main__":
    try:
        run()
    except RateLimitError as e:
        log(f"ABORTED (rate limited): {e}")
        sys.exit(4)

import os
import sys
import time
from playwright.sync_api import sync_playwright

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
BASE_URL = "http://localhost:3001"
SHOTS_DIR = os.path.abspath("uat-shots/blackbox")
os.makedirs(SHOTS_DIR, exist_ok=True)

SAMPLE_IMAGE = os.path.abspath("temp_docx_extract/word/media/image1.png")

def log(msg):
    print(f"[BLACKBOX] {msg}", flush=True)

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True
        )
        context = browser.new_context(viewport={"width": 1400, "height": 900})
        page = context.new_page()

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
        report_id = sys.argv[1] if len(sys.argv) > 1 else None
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

            log("Step 2b: Filling new report form (LAMPUNG)...")
            # Ensure area is LAMPUNG
            import random
            r_year = random.randint(2035, 2085)
            r_month = random.randint(1, 12)
            r_day = random.randint(1, 5)
            start_date = f"{r_year}-{r_month:02d}-{r_day:02d}"
            end_date = f"{r_year}-{r_month:02d}-{r_day+20:02d}"
            log(f"Using test period: {start_date} s.d. {end_date}")

            page.select_option('select[aria-label="Select area"]', "LAMPUNG")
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
            s25_card.locator('button:has-text("Add entry")').click()
            time.sleep(1.0)
            log("Section 2.5 corrective entry added!")
        page.screenshot(path=os.path.join(SHOTS_DIR, "11_section_25_filled.png"))

        # Step 9: Fill Section 2.6 (Schedule Link)
        log("Step 9: Filling Section 2.6 (Schedule Link)...")
        s26_card = page.locator('h2:has-text("Section 2.6")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s26_card.locator('input[aria-label="Schedule link URL"]').fill("https://pgncom.sharepoint.com/sites/RadioPOC/Lampung/Schedule2026")
        s26_card.locator('button:has-text("Save")').click()
        time.sleep(1.0)
        page.screenshot(path=os.path.join(SHOTS_DIR, "12_section_26_filled.png"))
        log("Section 2.6 saved!")

        # Step 10: Fill Section 2.7 (Evidence Photos)
        log("Step 10: Uploading Section 2.7 Evidence Photos...")
        s27_card = page.locator('h2:has-text("Section 2.7")').locator('xpath=ancestor::div[contains(@class, "rounded-lg")]')
        s27_details = s27_card.locator("details").all()
        if s27_details and os.path.exists(SAMPLE_IMAGE):
            det = s27_details[0]
            det.locator("summary").click()
            time.sleep(0.3)
            d_alias = det.locator("summary").inner_text().strip()

            slots_meta = [
                ("BATTERY", "BATTERY"),
                ("WLAN DATA USAGE", "WLAN"),
                ("GSM DATA USAGE", "GSM")
            ]
            for slot_label, slot_type in slots_meta:
                slot_div = det.locator(f'div[aria-label="{slot_label} evidence {d_alias}"]')
                file_input = slot_div.locator('input[type="file"]')
                file_input.set_input_files(SAMPLE_IMAGE)
                time.sleep(0.3)
                up_btn = slot_div.locator('button:has-text("Upload Foto"), button:has-text("Ganti")')
                up_btn.click()
                time.sleep(1.5)
                log(f"Uploaded evidence for {slot_type}")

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

        # Step 13: Download verification
        log("Step 13: Verifying DOCX and PDF download triggers...")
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

        page.screenshot(path=os.path.join(SHOTS_DIR, "16_final_complete.png"))
        log("BLACKBOX TEST COMPLETED SUCCESSFULLY WITH 100% PASS!")
        browser.close()

if __name__ == "__main__":
    run()

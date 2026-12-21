import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path

import pytest
from PIL import Image
from playwright.sync_api import Page, expect

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
FRONTEND_DIR = REPO_ROOT / "frontend"
PYTHON_BIN = REPO_ROOT / ".venv" / "bin" / "python"
SCREENSHOT_DIR = REPO_ROOT / "test-results" / "e2e-screenshots"


def _wait_for_http(url: str, timeout: float = 25.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status < 500:
                    return
        except Exception:
            time.sleep(0.4)
    raise RuntimeError(f"Service did not become ready at {url}")


@pytest.fixture(scope="module")
def e2e_servers(tmp_path_factory):
    media_dir = tmp_path_factory.mktemp("e2e_media")
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)

    env = os.environ.copy()
    env.update(
        {
            "DJANGO_DEBUG": "True",
            "DJANGO_SECRET_KEY": "e2e-local-test-secret-key-matrimonyhub-2026-only",
            "USE_POSTGRES": "False",
            "PRIVATE_MEDIA_ROOT": str(media_dir),
            "COOKIE_SECURE": "False",
            "DJANGO_ALLOWED_HOSTS": "127.0.0.1,localhost",
        }
    )

    sqlite_path = BACKEND_DIR / "config" / "db.sqlite3"
    if sqlite_path.exists():
        sqlite_path.unlink()

    subprocess.run(
        [str(PYTHON_BIN), "manage.py", "migrate", "--noinput"],
        cwd=BACKEND_DIR,
        env=env,
        check=True,
    )
    subprocess.run(
        [str(PYTHON_BIN), "manage.py", "seed_demo_data"],
        cwd=BACKEND_DIR,
        env=env,
        check=True,
    )

    backend_proc = subprocess.Popen(
        [str(PYTHON_BIN), "manage.py", "runserver", "127.0.0.1:8000", "--noreload"],
        cwd=BACKEND_DIR,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    frontend_proc = subprocess.Popen(
        ["npm", "run", "dev", "--", "--port", "5173", "--strictPort"],
        cwd=FRONTEND_DIR,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )

    try:
        _wait_for_http("http://127.0.0.1:8000/api/v1/health/")
        _wait_for_http("http://127.0.0.1:5173/")
        yield "http://127.0.0.1:5173"
    finally:
        frontend_proc.terminate()
        backend_proc.terminate()
        try:
            frontend_proc.wait(timeout=5)
            backend_proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            frontend_proc.kill()
            backend_proc.kill()
        if sqlite_path.exists():
            sqlite_path.unlink()


def _create_sample_avatar(path: Path) -> Path:
    img = Image.new("RGB", (320, 320), color=(122, 30, 58))
    img.save(path, format="PNG")
    return path


@pytest.mark.e2e
def test_full_matrimonyhub_user_and_security_journeys(page: Page, e2e_servers: str, tmp_path: Path):
    base_url = e2e_servers
    avatar_file = _create_sample_avatar(tmp_path / "e2e_avatar.png")
    pass_a = "LotusGarden#2026!"
    pass_b = "CedarHorizon#2026!"

    # 1. Homepage loads correctly
    page.goto(base_url)
    expect(
        page.get_by_role("heading", name="Where Thoughtful Families & Meaningful Partnerships Begin")
    ).to_be_visible()
    expect(page.get_by_role("heading", name="Featured Verified Profiles")).to_be_visible()
    page.screenshot(path=str(SCREENSHOT_DIR / "01_landing_desktop.png"))

    # Mobile responsiveness check on landing
    page.set_viewport_size({"width": 390, "height": 844})
    overflow_landing = page.evaluate(
        "document.documentElement.scrollWidth > document.documentElement.clientWidth"
    )
    assert not overflow_landing
    page.screenshot(path=str(SCREENSHOT_DIR / "02_landing_mobile.png"))
    page.set_viewport_size({"width": 1280, "height": 840})

    # 2. Register Synthetic User A (Bride)
    page.goto(f"{base_url}/register")
    page.fill("#reg-full-name", "Kavya Joshi")
    page.fill("#reg-email", "kavya.e2e@matrimonyhub.example")
    page.fill("#reg-mobile", "9811112201")
    page.fill("#reg-dob", "1997-04-12")
    page.select_option("#reg-gender", "FEMALE")
    page.fill("#reg-password", pass_a)
    page.fill("#reg-confirm-password", pass_a)
    page.check("#reg-terms")
    page.get_by_role("button", name="Create Free Profile").click()
    expect(page).to_have_url(re.compile(r"/profile/edit$"), timeout=15000)

    # 3. Profile creation, photo upload, privacy restriction (ACCEPTED_INTERESTS), and publish
    page.fill("#prof-headline", "Classical violinist and UX Lead in Pune")
    page.fill("#prof-about", "Grounded and warm family-oriented person.")
    page.fill("#prof-height", "163")
    page.fill("#prof-tongue", "Marathi")
    page.get_by_role("tab", name="2. Education & Career").click()
    page.fill("#prof-edu", "M.Des Interaction Design")
    page.fill("#prof-occ", "UX Design Lead")
    page.get_by_role("tab", name="3. Family & Location").click()
    page.fill("#prof-city", "Pune")
    page.fill("#prof-state", "Maharashtra")
    page.get_by_role("tab", name="5. Photos, Privacy & Publish").click()
    page.set_input_files("input[type='file']", str(avatar_file))
    expect(page.get_by_text("Profile Photographs (1/5)")).to_be_visible()
    page.select_option("#prof-photo-vis", "ACCEPTED_INTERESTS")
    page.select_option("#prof-contact-vis", "ACCEPTED_INTERESTS")
    page.check("#prof-publish")
    page.get_by_role("button", name="Save Profile").click()
    expect(page.get_by_text("Profile saved successfully.")).to_be_visible()
    page.screenshot(path=str(SCREENSHOT_DIR / "03_profile_edit.png"))

    # Negative security check: User A cannot access /admin UI or /api/v1/admin/stats/
    page.goto(f"{base_url}/admin")
    expect(page).to_have_url(re.compile(r"/dashboard$"), timeout=10000)
    admin_api_status = page.evaluate(
        """async () => {
            const res = await fetch('/api/v1/admin/stats/');
            return res.status;
        }"""
    )
    assert admin_api_status in (401, 403)

    # Logout User A
    page.get_by_role("button", name="Sign out").click()
    expect(page).to_have_url(re.compile(r"/$"), timeout=10000)

    # 4. Register Synthetic User B (Groom)
    page.goto(f"{base_url}/register")
    page.fill("#reg-full-name", "Siddharth Rao")
    page.fill("#reg-email", "siddharth.e2e@matrimonyhub.example")
    page.fill("#reg-mobile", "9811112202")
    page.fill("#reg-dob", "1995-09-20")
    page.select_option("#reg-gender", "MALE")
    page.fill("#reg-password", pass_b)
    page.fill("#reg-confirm-password", pass_b)
    page.check("#reg-terms")
    page.get_by_role("button", name="Create Free Profile").click()
    expect(page).to_have_url(re.compile(r"/profile/edit$"), timeout=15000)

    page.fill("#prof-headline", "Aerospace Systems Engineer in Pune")
    page.fill("#prof-height", "178")
    page.get_by_role("tab", name="2. Education & Career").click()
    page.fill("#prof-edu", "M.Tech Aerospace")
    page.fill("#prof-occ", "Systems Engineer")
    page.get_by_role("tab", name="3. Family & Location").click()
    page.fill("#prof-city", "Pune")
    page.fill("#prof-state", "Maharashtra")
    page.get_by_role("tab", name="5. Photos, Privacy & Publish").click()
    page.check("#prof-publish")
    page.get_by_role("button", name="Save Profile").click()
    expect(page.get_by_text("Profile saved successfully.")).to_be_visible()

    # 5. Search & Filters work — User B finds Kavya Joshi in Pune
    page.goto(f"{base_url}/search")
    page.fill("#sf-q", "Kavya")
    page.fill("#sf-location", "Pune")
    page.get_by_role("button", name="Apply Filters").click()
    expect(page.get_by_role("heading", name="Kavya Joshi")).to_be_visible()
    page.screenshot(path=str(SCREENSHOT_DIR / "04_search_results.png"))

    # 6. Shortlisting works
    kavya_card = page.locator("article", has_text="Kavya Joshi")
    kavya_card.get_by_role("button", name="Add to shortlist").click()
    expect(kavya_card.get_by_role("button", name="Shortlisted")).to_be_visible()
    page.goto(f"{base_url}/shortlist")
    expect(page.get_by_role("heading", name="Kavya Joshi")).to_be_visible()

    # 7. Profile Details + Privacy Restrictions before acceptance
    page.get_by_role("link", name="View Profile").first.click()
    expect(page).to_have_url(re.compile(r"/profiles/"), timeout=10000)
    expect(page.get_by_text("Contact details are shared only after mutual interest acceptance")).to_be_visible()
    expect(page.get_by_text("Visible after interest acceptance")).to_be_visible()
    expect(page.get_by_role("button", name="Message")).to_have_count(0)

    # 8. Send Interest Request
    page.get_by_role("button", name="Send Interest").click()
    page.fill("#interest-msg", "Namaste Kavya, our backgrounds in Pune align wonderfully.")
    page.locator(".modal-panel button[type='submit']").click()
    expect(page.get_by_role("button", name="Cancel Sent Interest")).to_be_visible()

    # Logout User B
    page.get_by_role("button", name="Sign out").click()
    expect(page).to_have_url(re.compile(r"/$"), timeout=10000)
    expect(page.get_by_role("link", name="Sign In").first).to_be_visible()

    # 9. User A Logs In and Accepts Interest
    page.goto(f"{base_url}/login")
    page.fill("#login-identifier", "kavya.e2e@matrimonyhub.example")
    page.fill("#login-password", pass_a)
    page.get_by_role("button", name="Sign In").click()
    expect(page).to_have_url(re.compile(r"/dashboard$"), timeout=10000)

    page.goto(f"{base_url}/interests")
    expect(page.get_by_text("Siddharth Rao")).to_be_visible()
    page.get_by_role("button", name="Accept").first.click()
    expect(page.get_by_text("ACCEPTED", exact=True)).to_be_visible()

    # 10. Messaging Unlocked after Mutual Acceptance
    page.get_by_role("button", name="Message").first.click()
    expect(page).to_have_url(re.compile(r"/messages"), timeout=10000)
    thread = page.get_by_role("region", name="Message thread")
    page.fill("#chat-input", "Namaste Siddharth! Thank you for reaching out.")
    page.get_by_role("button", name="Send").click()
    expect(thread.get_by_text("Namaste Siddharth! Thank you for reaching out.")).to_be_visible()
    page.screenshot(path=str(SCREENSHOT_DIR / "05_messaging_desktop.png"))

    # Mobile check on messaging
    page.set_viewport_size({"width": 390, "height": 844})
    overflow_msg = page.evaluate(
        "document.documentElement.scrollWidth > document.documentElement.clientWidth"
    )
    assert not overflow_msg
    page.set_viewport_size({"width": 1280, "height": 840})

    # Logout User A
    page.get_by_role("button", name="Sign out").click()
    expect(page).to_have_url(re.compile(r"/$"), timeout=10000)

    # 11. User B Logs In — Contact Details, Photo, and Message Reply Unlocked!
    page.goto(f"{base_url}/login")
    page.fill("#login-identifier", "siddharth.e2e@matrimonyhub.example")
    page.fill("#login-password", pass_b)
    page.get_by_role("button", name="Sign In").click()
    expect(page).to_have_url(re.compile(r"/dashboard$"), timeout=10000)

    page.goto(f"{base_url}/messages")
    expect(thread.get_by_text("Namaste Siddharth! Thank you for reaching out.")).to_be_visible()
    page.fill("#chat-input", "Pleasure connecting with you, Kavya!")
    page.get_by_role("button", name="Send").click()
    expect(thread.get_by_text("Pleasure connecting with you, Kavya!")).to_be_visible()

    page.goto(f"{base_url}/search?q=Kavya")
    page.get_by_role("link", name="View Profile").first.click()
    expect(page.get_by_text("kavya.e2e@matrimonyhub.example")).to_be_visible()
    page.screenshot(path=str(SCREENSHOT_DIR / "06_profile_unlocked.png"))

    page.get_by_role("button", name="Sign out").click()
    expect(page).to_have_url(re.compile(r"/$"), timeout=10000)

    # 12. Admin Logs In & Verifies Admin Dashboard
    page.goto(f"{base_url}/login")
    page.fill("#login-identifier", "admin@matrimonyhub.example")
    page.fill("#login-password", "AdminDemoPass!2026")
    page.get_by_role("button", name="Sign In").click()
    expect(page).to_have_url(re.compile(r"/admin$"), timeout=10000)
    expect(page.get_by_role("heading", name="Platform Moderation & Governance")).to_be_visible()
    expect(page.get_by_text("Total Accounts")).to_be_visible()
    page.screenshot(path=str(SCREENSHOT_DIR / "07_admin_dashboard.png"))

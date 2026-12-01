"""Optional rendered checks using an already installed Playwright and Chromium.
Serve the repository first; no browser/dependency installation is performed.
Usage: python3 tests/return-planning-browser.py http://127.0.0.1:8771
"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8771'
results = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for width in [390, 768, 1440]:
        for filename in ['index.html', 'karte.html']:
            page = browser.new_page(viewport={'width': width, 'height': 1000})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'{base}/{filename}?q=Schwengimatt', wait_until='domcontentloaded')
            if filename == 'index.html':
                page.locator('.site-card').first.wait_for()
                page.locator('.site-card summary').first.click()
                panel = page.locator('.site-card[open] .return-planning')
                expected = 'Schwengimatt Nord'
            else:
                page.locator('.site-row').first.wait_for()
                page.locator('.site-row').first.click()
                page.locator('[data-point-id="10-1"]').click()
                panel = page.locator('#detail-content .return-planning')
                expected = 'Schwengimatt unten'
            panel.wait_for(state='visible')
            assert panel.count() == 1
            assert f'Startposition: {expected}' in panel.inner_text()
            assert panel.locator('h3', has_text='Landen').count() == 1
            assert panel.locator('h3', has_text='Anreise und Solo-Rückholung').count() == 1
            assert 'keinen Parkplatz, Landeplatz oder ÖV-Halt' in panel.inner_text()
            assert 'aktuelle Fahrpläne sind nicht hinterlegt' in panel.inner_text()
            links = panel.locator('a')
            assert links.count() == 1
            assert panel.locator('xpath=..').locator('.source-context a').count() >= 1
            assert links.first.inner_text() == 'Startposition in Google Maps ↗'
            if filename == 'karte.html':
                assert links.first.get_attribute('href').endswith('47.29128%2C7.67795')
            toggle = panel.locator('summary')
            toggle.focus()
            page.keyboard.press('Enter')
            assert panel.locator('details').get_attribute('open') is not None
            assert 'Kein geeigneter regulärer Bergbus' in panel.inner_text()
            # Check actual laid-out content at all widths; the surrounding detail can scroll vertically.
            assert panel.evaluate('(e)=>e.scrollWidth <= e.clientWidth + 1')
            assert panel.evaluate('(e)=>e.getBoundingClientRect().right <= window.innerWidth + 1')
            assert not errors, errors
            panel.scroll_into_view_if_needed()
            screenshot = Path(f'/tmp/return-planning-{width}-{filename}.png')
            panel.screenshot(path=str(screenshot))
            results.append({'page': filename, 'width': width, 'checks': ['single panel', 'selected launch', 'original landing/access', 'unknown destinations/timetables', 'source and launch links', 'keyboard disclosure', 'panel layout', 'no page errors'], 'page_errors': errors, 'map_library_available': page.evaluate('Boolean(window.maplibregl)') if filename == 'karte.html' else None, 'screenshot': str(screenshot)})
            page.close()
    # Unknown permission and route facts stay visible for a school-only site.
    page = browser.new_page(viewport={'width': 390, 'height': 1000})
    page.goto(f'{base}/index.html?q=Brandberg', wait_until='domcontentloaded')
    page.locator('.site-card summary').first.click()
    panel = page.locator('.site-card[open] .return-planning')
    assert 'Kein allgemein öffentlich freier Landeplatz' in panel.inner_text()
    assert 'Ohne Zustimmung der Flugschule keine eigenständige Solo-Flugoption' in panel.inner_text()
    results.append({'page': 'index.html?q=Brandberg', 'width': 390, 'uncertainty_checks': 2})
    browser.close()
print(json.dumps({'browser': 'Headless Chromium; CSS viewport emulation, no native-device claim', 'results': results}, indent=2))

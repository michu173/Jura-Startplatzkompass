"""Optional Chromium presentation checks; requires Playwright and a local server.
Run: python tests/source-context.browser.py http://127.0.0.1:8872
This checks rendering, not current source facts or native-device acceptance.
"""
import json
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8872'
results = []

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', headless=True,
        args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for width in [390, 768, 1440]:
        page = browser.new_page(viewport={'width': width, 'height': 900})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/index.html?q=Tannmatt', wait_until='networkidle')
        card = page.locator('.site-card[data-id="22"]')
        assert 'Klärung offen: Windsektor' in card.locator(':scope > summary').inner_text()
        card.locator(':scope > summary').click()
        context = card.locator('.source-context')
        assert '13.10.2026' in context.inner_text()
        assert '12.10.2026' in context.inner_text()
        assert 'Windsektor · Klärung offen' in context.inner_text()
        assert 'SHV-Quellenzuordnung' in context.inner_text()
        assert 'keine aktuelle Betriebs- oder Wetterprüfung' in context.inner_text()
        provenance = context.locator('.source-provenance')
        provenance.locator('summary').focus()
        page.keyboard.press('Enter')
        assert provenance.evaluate('(node) => node.open')
        assert card.evaluate('(node) => node.open'), 'nested disclosure must leave site open'
        assert context.locator('a').count() == 2
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert context.evaluate('(node) => node.scrollWidth <= node.clientWidth')
        results.append({'viewport': width, 'view': 'list', 'passed': True})
        # Fallback path keeps source context available even without the remote CDN.
        page.route('https://**/*', lambda route: route.abort())
        page.goto(base + '/karte.html?q=Niederwiler', wait_until='networkidle')
        page.locator('.site-row[data-id="29"]').click()
        context = page.locator('#detail-content .source-context')
        assert '13.10.2026' in context.inner_text()
        assert 'Status · Klärung offen' in context.inner_text()
        assert 'öffentliche Freigabe/LP-Regeln offen' in context.inner_text()
        assert context.evaluate('(node) => node.scrollWidth <= node.clientWidth')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        results.append({'viewport': width, 'view': 'map detail without CDN', 'passed': True})
        page.close()
    browser.close()
print(json.dumps({'checks': results, 'native_device_acceptance': False,
    'external_source_freshness_verified': False}, indent=2))

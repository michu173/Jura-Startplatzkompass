"""Optional acceptance runner: Python Playwright + installed Chromium, no app dependencies.
Serve the repository, then: python3 tests/run-personal-browser.py http://127.0.0.1:8779
Uses an isolated ephemeral browser profile; external map providers are blocked.
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

async def main():
    base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8779'
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(
            executable_path='/usr/bin/chromium', headless=True,
            args=['--no-sandbox', '--disable-dev-shm-usage'])
        context = await browser.new_context(viewport={'width': 430, 'height': 932})
        await context.route('https://**/*', lambda route: route.abort())
        page = await context.new_page()
        await page.goto(base.rstrip('/') + '/tests/personal-browser-check.html', wait_until='domcontentloaded')
        await page.wait_for_function("document.querySelector('#result').textContent !== 'RUNNING'", timeout=30000)
        result = json.loads(await page.locator('#result').inner_text())
        if result['status'] == 'PASS':
            keyboard_context = await browser.new_context(viewport={'width': 390, 'height': 844})
            keyboard = await keyboard_context.new_page()
            await keyboard.goto(base.rstrip('/') + '/index.html')
            await keyboard.locator('.site-card[data-id="10"] > summary').click()
            button = keyboard.locator('.site-card[data-id="10"] [data-personal-favourite]')
            for key, expected in [('Space', 'true'), ('Enter', 'false')]:
                await button.focus()
                await keyboard.keyboard.press(key)
                assert await button.get_attribute('aria-pressed') == expected
                assert await button.evaluate('(node)=>document.activeElement===node')
                result['results'].append(f'Native {key} favourite toggle restores action focus')
            await keyboard.keyboard.press('Space')
            await keyboard.locator('[data-personal-filter]').check()
            await button.focus()
            await keyboard.keyboard.press('Enter')
            assert await keyboard.locator('.site-card').count() == 0
            assert await keyboard.locator('[data-personal-filter]').evaluate('(node)=>document.activeElement===node')
            result['results'].append('Native keyboard removal of filtered favourite restores filter focus')
            await keyboard_context.route('https://**/*', lambda route: route.abort())
            await keyboard.goto(base.rstrip('/') + '/karte.html?q=Schwengimatt')
            row = keyboard.locator('.site-row[data-id="10"]')
            await row.focus()
            await keyboard.keyboard.press('Enter')
            favourite = keyboard.locator('#detail-content [data-personal-favourite]')
            await favourite.focus()
            await keyboard.keyboard.press('Space')
            assert await favourite.get_attribute('aria-pressed') == 'true'
            await keyboard.keyboard.press('Escape')
            assert await row.evaluate('(node)=>node===document.activeElement')
            result['results'].append('Map detail restores focus to the replaced launch row after a favourite change')
            result['checks'] = len(result['results'])
            await keyboard_context.close()
        print(json.dumps(result, indent=2, ensure_ascii=False))
        await browser.close()
        if result['status'] != 'PASS':
            raise SystemExit(1)

asyncio.run(main())

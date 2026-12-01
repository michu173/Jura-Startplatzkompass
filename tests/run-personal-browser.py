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
        print(json.dumps(result, indent=2, ensure_ascii=False))
        await browser.close()
        if result['status'] != 'PASS':
            raise SystemExit(1)

asyncio.run(main())

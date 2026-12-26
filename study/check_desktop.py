"""Optional offline checks. Requires Playwright for Python and Chromium."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
import os
os.chdir(Path(__file__).resolve().parent)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"])
    for webgl in (True, False):
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.set_default_timeout(10000)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.context.set_offline(True)
        prefix = "" if webgl else "<script>HTMLCanvasElement.prototype.getContext=()=>null</script>"
        page.set_content(prefix + Path("Sortit.html").read_text(encoding="utf8"))
        page.evaluate("document.fonts.ready")
        page.add_style_tag(content="html{scroll-behavior:auto!important}")
        assert page.evaluate("Array.from(document.images).every(i=>!i.src||i.naturalWidth>0)")
        assert "6." in page.inner_text("#bagstat")
        page.click("#extra")
        assert "Второй свет" in page.inner_text("#bagstat")
        page.select_option("#bagtype", "1")
        assert "шире" in page.inner_text("#bagstat")
        page.select_option("#bagtype", "2")
        assert "240" in page.inner_text("#bagstat")
        if webgl:
            page.click("#views button:last-child")
            assert page.locator("#packView canvas").count() == 1
        else:
            assert page.locator("#flat rect").count() == 7
        page.click("#head")
        assert "не подтверждена" in page.inner_text("#bagstat")
        for i in [2, 3, 4, 5, 6, 1]:
            page.click(f"#camButtons button:nth-child({i})")
        if webgl:
            assert page.locator("#room canvas").count() == 1
        else:
            assert page.locator("#room img").is_visible()
        for i, expected in enumerate(["Шкаф 01", "П03", "Шкаф 01", "Шкаф 01", "карман", "карман"], 1):
            page.click(f"#speech button:nth-child({i})")
            current = page.inner_text("#where")
            assert expected in current
            if i in (1, 3, 4):
                assert current == "Шкаф 01"
            assert ("good" in page.get_attribute("#risk", "class")) == (i == 5)
        page.click("#undo")
        page.click("#reset")
        page.click("#netMode button:last-child")
        assert "условный маршрут" in page.text_content("#net")
        page.click("#take")
        page.click("#cables button:last-child")
        assert "Ничего" in page.inner_text("#cRisk")
        page.select_option("#channels", "1")
        assert "50 мин" in page.inner_text("#timing")
        page.click("#lamp")
        assert "5 мин" in page.inner_text("#timing")
        page.click("#tread button:last-child")
        assert "запрещает" in page.inner_text("#tm")
        page.click("#minutes button:last-child")
        page.click("figure img")
        page.keyboard.press("Escape")
        for width in (1080, 1280, 1920):
            page.set_viewport_size({"width":width,"height":815})
            assert page.evaluate("document.body.scrollWidth") <= width
        assert not errors, errors
        page.close()
        print("Desktop checks passed. WebGL =", webgl)
    browser.close()

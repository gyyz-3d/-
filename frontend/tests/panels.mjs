import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({ channel: "chromium" });
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      hasTouch: mobile,
      isMobile: mobile,
      colorScheme: mobile ? "dark" : "light",
      offline: true,
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    page.on("request", (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    const click = (selector) =>
      mobile ? page.tap(selector) : page.click(selector);
    const shot = async (name) => {
      if (Deno.env.get("UI_SHOTS")) {
        await page.screenshot({
          path: resolve(
            Deno.env.get("UI_SHOTS"),
            name + (mobile ? "-mobile" : "") + ".png",
          ),
        });
      }
    };
    await page.goto(pathToFileURL(resolve("../dist/index.html")).href, {
      timeout: 30000,
    });
    await page.waitForSelector("html[data-ready=yes]", { timeout: 20000 });
    await shot("hud");
    if (mobile) {
      const fast = page.locator('[data-hold="ShiftLeft"]');
      const rect = await fast.boundingBox();
      assert.ok(rect);
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.mouse.down();
      assert.ok(await page.evaluate(() => ui.hold.has("ShiftLeft")));
      await page.mouse.up();
      await page.waitForFunction(() => ui.hold.size === 0);
      await page.tap("#touchUp");
    }
    await click('[data-do="menu"]');
    await shot("menu");
    await click('#body [data-do="light"]');
    await shot("settings");
    await click("text=精细");
    await click("text=雨后");
    const slider = page.getByRole("slider");
    await slider.press("Home");
    await slider.press("ArrowRight");
    assert.equal(
      await slider.getAttribute("aria-valuenow") ?? await slider.inputValue(),
      "1",
    );
    assert.equal(await page.evaluate(() => renderer.quality), 2);
    await click("#back");
    for (const mode of ["rooms", "wings", "cars", "help", "about"]) {
      await click('#body [data-do="' + mode + '"]');
      assert.equal(await page.getAttribute("#sheet", "data-mode"), mode);
      await page.locator(".cards img").evaluateAll((images) =>
        Promise.all(images.map((img) => img.decode()))
      );
      if (mode === "rooms") await shot("rooms");
      if (["rooms", "cars", "wings"].includes(mode)) {
        assert.equal(
          await page.locator(".cards button").count(),
          mode === "cars" ? 3 : 9,
        );
      }
      await click("#back");
    }
    await click(".wide button");
    await page.waitForSelector("#hud");
    await page.waitForFunction(() => frame()[73] === 1);
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Offline panels passed", mobile ? "touch" : "desktop");
  }
} finally {
  await browser.close();
}

import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("work", { recursive: true });
const url = process.env.URL || "http://localhost:5173/";
const browser = process.env.SAFARI
  ? await webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : await chromium.launch({
      channel: "chrome",
      args: ["--enable-unsafe-swiftshader"],
    });
try {
  let page = await browser.newPage({
    viewport: { width: 1024, height: 640 },
    hasTouch: !!process.env.TOUCH,
  });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 350));
  });
  let shot = async (n) =>
    page.screenshot({ path: "work/" + n + ".jpg", quality: 90 });
  if (!process.env.URL) {
    await page.route(/\/main.js(\?.*)?$/, async (route) => {
      let r = await route.fetch(),
        source = await r.text();
      await route.fulfill({
        response: r,
        body:
          source +
          `
 window.play={
 get state(){return [stage,ended,active,secret,pos.x,pos.z,renderer.info.render.triangles]},
 walk(x,z){
 let d=Math.hypot(x*S-pos.x,z*S-pos.z)
 yaw=Math.atan2(pos.x-x*S,pos.z-z*S);pitch=0
 keys.add('KeyW')
 let k=0
 while(Math.hypot(x*S-pos.x,z*S-pos.z)>.19&&++k<1000)game(.035)
 keys.delete('KeyW');speed.setScalar(0)
 if(k>=1000)throw Error('Collisione '+pos.toArray()+' -> '+x+','+z)
 },
 focus(i){
 let obj=i==5?special.figure.position.clone().add(new V(0,1.34,0)):targets[i].pos
 let v=obj.clone().sub(pos);yaw=Math.atan2(-v.x,-v.z);pitch=Math.atan2(v.y,Math.hypot(v.x,v.z))
 setAim(true);game(.02);draw(.02);cool=0
 if(i!==5&&focused()!=i)throw Error('Fuoco '+focused()+' invece di '+i)
 },
 shoot,draw
 }`,
      });
    });
  }
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#start:enabled", { timeout: 30000 });
  console.log("load ms", await page.evaluate(() => performance.now()), errors);
  assert(!errors.length);
  await shot("first");
  await page.locator("#start").click();
  await page.waitForTimeout(510);
  if (process.env.URL) {
    if (process.env.TOUCH) {
      await page.locator("#aim").tap();
      await page.locator("#help").tap();
    } else {
      await page.keyboard.down("w");
      await page.waitForTimeout(1100);
      await page.keyboard.up("w");
      await page.keyboard.press("f");
    }
    await page.waitForTimeout(330);
    assert(await page.locator("#lens").isVisible());
    await shot(process.env.TOUCH ? "mobile" : "online");
    console.log(
      await page.evaluate(() => [
        performance
          .getEntriesByType("resource")
          .reduce((n, r) => n + r.transferSize, 0),
        document.querySelector("canvas").width,
      ]),
    );
  } else {
    let state = async () => page.evaluate(() => play.state);
    let walk = (x, z) => page.evaluate(([x, z]) => play.walk(x, z), [x, z]);
    let snap = async (i, n) => {
      await page.evaluate((i) => play.focus(i), i);
      await page.waitForTimeout(760);
      await shot(n);
      await page.evaluate(() => {
        play.shoot();
      });
      console.log(n, await state());
    };
    console.log("began", await state());
    await walk(4, 4);
    await snap(0, "sisters");
    assert.equal((await state())[0], 1);
    await snap(5, "ghost");
    assert((await state())[3]);
    await walk(0, 4);
    await walk(0, 0);
    await snap(1, "tv");
    assert.equal((await state())[0], 2);
    await page.reload();
    await page.locator("#start:enabled").click();
    assert.equal((await state())[0], 2);
    await walk(0, 1);
    await walk(8, 1);
    await walk(8, 0);
    await snap(2, "phone");
    await walk(8, 1);
    await walk(4, 1);
    await walk(4, 0);
    await snap(3, "door");
    assert.equal((await state())[0], 4);
    let saved = await page.evaluate(() =>
      localStorage.getItem("fuori-orario-cap1-v1"),
    );
    await snap(3, "door2");
    assert((await state())[1]);
    await shot("final");
    for (let secret of [true, false]) {
      await page.evaluate(
        ([s, secret]) =>
          localStorage.setItem(
            "fuori-orario-cap1-v1",
            JSON.stringify({ ...JSON.parse(s), secret }),
          ),
        [saved, secret],
      );
      await page.reload();
      await page.locator("#start:enabled").click();
      await walk(4, 1);
      await walk(8, 1);
      await walk(8, 4);
      await walk(4, 4);
      await snap(0, "back");
      assert.equal(
        await page.locator("#title").innerText(),
        secret ? "Dietro l’obiettivo" : "Due sorelle",
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

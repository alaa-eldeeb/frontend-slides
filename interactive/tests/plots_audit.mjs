import { launchChromium } from "./launch.mjs";
const html = process.argv[2] || "ifft_lecture.html";
const browser = await launchChromium();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto("file:///home/user/frontend-slides/interactive/" + html, { waitUntil: "load" });
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const names = new Set();
  document.querySelectorAll(".scene").forEach((s, i) => {
    s.querySelectorAll("svg[data-plot]").forEach((svg) => {
      const name = svg.getAttribute("data-plot");
      const clone = svg.cloneNode(false);
      try {
        window.DECKPLOTS[name](clone);
        const nanEls = [...clone.querySelectorAll("*")].filter((el) => [...el.attributes].some((a) => /NaN/.test(a.value)));
        if (nanEls.length) {
          names.add(`${i + 1}:${name}:NaN ` + nanEls.slice(0, 2).map((el) => el.tagName + "('" + el.textContent.slice(0, 40) + "')[" + [...el.attributes].map((a) => a.name + "=" + a.value).join(" ") + "]").join(" | "));
        } else names.add(`${i + 1}:${name}:ok`);
      } catch (e) {
        names.add(`${i + 1}:${name}:THROW ${e.message}`);
      }
    });
  });
  return [...names];
});
console.log(out.join("\n"));
await browser.close();

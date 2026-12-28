import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("a ticket is filed, claimed, refused to somebody else, and finished", async ({ page }) => {
  await page.goto("./");
  await page.getByLabel("What is wanted?").fill("Show the week number");
  await page.getByRole("button", { name: "File it" }).click();
  const ticket = page.locator("#tickets").getByRole("listitem").filter({ hasText: "Show the week number" });
  await expect(ticket).toContainText("DEMO-3 · waiting");
  await ticket.getByRole("button", { name: "Claim" }).click();
  await expect(ticket).toContainText("held by Ann");
  await page.getByRole("button", { name: "Ben", exact: true }).click();
  await ticket.getByRole("button", { name: "Claim" }).click();
  await expect(page.locator("#answer")).toContainText('"reason": "held"');
  await expect(page.locator("#call")).toHaveText('await board.claim("DEMO-3", "Ben");');
  await page.getByRole("button", { name: "Ann", exact: true }).click();
  await ticket.getByRole("button", { name: "Finish" }).click();
  await expect(ticket).toContainText("done in 1.0.0");
});

test("a title that is too short is refused in words", async ({ page }) => {
  await page.goto("./");
  await page.getByLabel("What is wanted?").fill("Clock");
  await page.getByRole("button", { name: "File it" }).click();
  await expect(page.locator("#answer")).toContainText('"reason": "invalid"');
  await expect(page.locator("#tickets").getByRole("listitem")).toHaveCount(2);
});

test("each ready call opens the practice board with its answer", async ({ page }) => {
  await page.goto("./#examples");
  for (const id of ["list-example", "claim-example"]) {
    const example = page.locator(`#${id}`);
    const call = await example.textContent();
    await example.click();
    await expect(page.locator("#try")).toBeVisible();
    await expect(page.locator("#call")).toHaveText(call ?? "");
    await expect(page.locator("#answer")).toContainText(id === "list-example" ? "Dim the screen after sunset" : '"ok": true');
    await page.locator("#tab-examples").click();
  }
});

test("nothing leaves the page", async ({ page, baseURL }) => {
  const away: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(baseURL ?? "") && !request.url().startsWith("data:")) away.push(request.url());
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Finish" }).first().click();
  await expect(page.locator("#tickets").getByRole("listitem").first()).toContainText("done in 1.0.0");
  await page.locator("#tab-more").click();
  // A phone hides the second game card. Check even the images that are normally lazy.
  await page.locator("main img").evaluateAll((images) => Promise.all(images.map((node) => {
    const image = node as HTMLImageElement;
    image.loading = "eager";
    return image.decode();
  })));
  expect(away).toEqual([]);
});

for (const scheme of ["light", "dark"] as const) {
  for (const lang of ["en", "ja"] as const) {
    test(`the demo in ${lang}, ${scheme}, fits and passes axe`, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`./?lang=${lang}`);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("#tickets").getByRole("listitem")).toHaveCount(2);
      const clock = lang === "ja" ? "時計に日付を表示する" : "Show the date on the clock";
      await expect(page.locator("#tickets")).toContainText(clock);
      await expect(page.locator("#answer")).toContainText(clock);
      await info.attach("page", { body: await page.screenshot({ fullPage: true, path: info.outputPath("page.png") }), contentType: "image/png" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.flatMap(({ id, nodes }) => nodes.map(({ target, failureSummary }) => ({ id, target, failureSummary })))).toEqual([]);
    });
  }
}

for (const path of ["docs/", "docs/ja/"]) {
  test(`${path} opens and passes axe`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.flatMap(({ id, nodes }) => nodes.map(({ target, failureSummary }) => ({ id, target, failureSummary })))).toEqual([]);
  });
}

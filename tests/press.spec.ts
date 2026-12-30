import { expect, test } from './page';

for (const path of ['/', '/projects/freshquet/', '/nothing-here/'])
  test(`the browser puts no color of its own over what a finger presses on ${path}`, async ({ page }) => {
    await page.goto(path);
    const known = await page.evaluate(() => CSS.supports('-webkit-tap-highlight-color', 'transparent'));
    test.skip(!known, 'This browser has no such color.');
    const colored = await page.locator('a, button, [role=button], input, summary').evaluateAll((all) =>
      all
        .filter((part) => getComputedStyle(part).getPropertyValue('-webkit-tap-highlight-color') !== 'rgba(0, 0, 0, 0)')
        .map((part) => part.outerHTML.slice(0, 80)),
    );
    expect(colored).toEqual([]);
  });

for (const [part, name, property] of [
  ['.top nav', 'About', 'color'],
  ['.bottom', 'GitHub', 'text-decoration-color'],
])
  test(`on a phone, a press on the text link ${name} shows on the link`, async ({ page }) => {
    await page.goto('/');
    test.skip(await page.evaluate(() => matchMedia('(hover: hover)').matches), 'Here a hover shows it already.');
    const link = page.locator(part).getByRole('link', { name });
    const look = () => link.evaluate((link, property) => getComputedStyle(link).getPropertyValue(property), property);
    const before = await look();
    await link.hover();
    expect(await look()).toBe(before);
    await page.mouse.down();
    await expect.poll(look).not.toBe(before);
  });

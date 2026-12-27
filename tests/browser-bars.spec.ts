import type { Page } from '@playwright/test';
import { expect, gallery, openGallery, openProject, still, test, tray } from './page';

/**
 * Safari gives its bars the colour of the fixed element 4 pixels inside the top and the bottom of the screen.
 * It wants one that is more than 10 pixels high and at least 90% of the width.
 */
const seen = (page: Page) =>
  page.evaluate(() => {
    // The strips let a press through, so they cannot be found without this.
    const style = document.createElement('style');
    style.textContent = '.edge { pointer-events: auto !important }';
    document.head.append(style);
    const colours = [4, innerHeight - 4].map((y) => {
      const found = document.elementFromPoint(innerWidth / 2, y)!;
      const { width, height } = found.getBoundingClientRect();
      const { position, backgroundColor } = getComputedStyle(found);
      return position === 'fixed' && height > 10 && width >= innerWidth * 0.9 ? backgroundColor : `${found.tagName}.${found.className}`;
    });
    style.remove();
    return colours;
  });

const themes = {
  light: { project: 'rgb(189, 190, 194)', gallery: 'rgb(242, 244, 248)' },
  dark: { project: 'rgb(5, 5, 6)', gallery: 'rgb(35, 39, 47)' },
};
for (const [colorScheme, colours] of Object.entries(themes) as ['light' | 'dark', typeof themes.light][]) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });
    test('Safari finds the colour for its bars', async ({ page }) => {
      await openGallery(page, 'fluenttasks');
      expect(await seen(page)).toEqual([colours.gallery, colours.gallery]);
      await page.keyboard.press('Escape');
      await expect(gallery(page)).toHaveCount(0);
      expect(await seen(page)).toEqual([colours.project, colours.project]);
    });
  });
}

test('the grey is the same around a project on a phone', async ({ page, viewport }) => {
  test.skip(viewport!.width > 1000, 'A computer has a shadow there');
  await openProject(page, 'fluenttasks');
  await still(page);
  expect(await tray(page).evaluate((node) => getComputedStyle(node).boxShadow)).toMatch(/^rgba\(0, 0, 0, 0\) 0px 0px 0px 1px$/);
});

test('nothing covers the lower edge of the previews', async ({ page, viewport }) => {
  test.skip(viewport!.width > 1000, 'A computer has no cover there');
  await openProject(page, 'dotworkout');
  const { edge, cover } = await tray(page).evaluate((node) => {
    const content = node.querySelector('.tray-content')!;
    content.scrollTop = content.scrollHeight;
    const bar = node.querySelector('.tray-bar')!;
    return {
      // The line around a preview is 1 pixel wide.
      edge: node.querySelector('.reel .thumb')!.getBoundingClientRect().bottom + 1,
      cover: bar.getBoundingClientRect().top + bar.clientTop + parseFloat(getComputedStyle(bar, '::before').top),
    };
  });
  expect(cover).toBeGreaterThanOrEqual(edge);
});

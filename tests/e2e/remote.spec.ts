import { expect, test } from '@playwright/test';
import { REMOTE_PAGES } from '../../src/remotePages';

for (const [pageName, title] of [['usage', '使い方'], ['info', 'お知らせ']] as const) {
  test(`${title}は既存サーバーのHTTPSページを読み込み、再読み込みで更新される`, async ({ page }) => {
    let revision = 1;
    const requests: string[] = [];
    await page.route(REMOTE_PAGES[pageName], async route => {
      requests.push(route.request().url());
      await route.fulfill({
        contentType: 'text/html; charset=utf-8',
        headers: { 'Cache-Control': 'no-store' },
        body: `<html lang="ja"><body><h1>${title} 更新${revision}</h1><div style="height:3000px">サーバー側のコンテンツ</div></body></html>`,
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: title, exact: true }).click();
    const frame = page.frameLocator(`iframe[title="${title}のページ"]`);
    await expect(frame.getByRole('heading', { name: `${title} 更新1` })).toBeVisible();
    revision = 2;
    await page.getByRole('button', { name: '再読み込み', exact: true }).click();
    await expect(frame.getByRole('heading', { name: `${title} 更新2` })).toBeVisible();
    expect(requests.length).toBeGreaterThanOrEqual(2);
    expect(requests.every(url => url === REMOTE_PAGES[pageName])).toBe(true);
    expect(await page.getByTestId('app-page').evaluate(element => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: '戻る', exact: true }).click();
    await expect(page.getByRole('button', { name: 'スタート', exact: true })).toBeVisible();
  });
}

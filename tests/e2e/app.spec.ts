import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { homeArtworkLayout } from '../../src/homeArtworkLayout';
import titleArtwork from '../../src/titleArtwork.json';

test('人数・名前の入力はEnterや入力欄外のタップで終了でき、別欄への移動も妨げない', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  const men = page.getByLabel('男の人数'), women = page.getByLabel('女の人数');
  await men.fill('2');
  await men.press('Enter');
  await expect(men).not.toBeFocused();
  await men.click();
  await women.click();
  await expect(women).toBeFocused();
  await women.fill('0');
  await page.getByText('（合計144人まで）', { exact: true }).click();
  await expect(women).not.toBeFocused();
  await men.click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByRole('heading', { name: '席の配置', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '名前の設定', exact: true }).click();
  const first = page.getByLabel('男1番の名前', { exact: true });
  const second = page.getByLabel('男2番の名前', { exact: true });
  await first.fill('田中');
  await first.press('Enter');
  await expect(first).not.toBeFocused();
  await first.click();
  await second.click();
  await expect(second).toBeFocused();
  await page.getByText('1番', { exact: true }).click();
  await expect(second).not.toBeFocused();
  await expect(first).toHaveValue('田中');
});

async function expectNoPageScroll(page: Page) {
  const bounds = await page.getByTestId('app-page').evaluate(element => ({
    scrollHeight: element.scrollHeight,
    height: element.clientHeight,
    documentHeight: document.documentElement.scrollHeight,
    viewportHeight: window.innerHeight,
    width: element.scrollWidth,
    viewportWidth: element.clientWidth,
  }));
  expect(bounds.scrollHeight).toBeLessThanOrEqual(bounds.height + 1);
  expect(bounds.documentHeight).toBeLessThanOrEqual(bounds.viewportHeight + 1);
  expect(bounds.width).toBeLessThanOrEqual(bounds.viewportWidth + 1);
  const version = page.getByTestId('app-version');
  if (await version.count()) {
    const position = await version.boundingBox();
    const area = await page.getByTestId('content-safe-area').evaluate(element => {
      const rect = element.getBoundingClientRect(), style = getComputedStyle(element);
      return {
        left: rect.left + parseFloat(style.paddingLeft),
        right: rect.right - parseFloat(style.paddingRight),
        top: rect.top + parseFloat(style.paddingTop),
      };
    });
    expect(position!.x).toBeGreaterThanOrEqual(area.left);
    expect(position!.x + position!.width).toBeLessThanOrEqual(area.right);
    expect(position!.y).toBeGreaterThanOrEqual(area.top);
  }
  const buttons = await page.getByTestId('app-page').getByRole('button').evaluateAll(elements =>
    elements.filter(element => element.getClientRects().length > 0).map(element => {
      const { y, height } = element.getBoundingClientRect();
      return { y, height, label: element.getAttribute('aria-label') ?? '' };
    }));
  for (const box of buttons) {
    expect(box.y).toBeGreaterThanOrEqual(-1);
    expect(box.y + box.height).toBeLessThanOrEqual(bounds.viewportHeight + 1);
    if (!/^\d+行\d+列、/.test(box.label)) {
      expect(box.height).toBeGreaterThanOrEqual(48);
    }
  }
}

async function expectA4Preview(page: Page) {
  await expect.poll(async () => {
    const frame = await page.getByTestId('export-preview-area').boundingBox();
    const preview = await page.getByTestId('export-preview').boundingBox();
    if (!frame || !preview || preview.height <= 0) return false;
    return Math.abs(preview.width / preview.height - 3508 / 2480) < 0.01 &&
      preview.x >= frame.x - 1 && preview.y >= frame.y - 1 &&
      preview.x + preview.width <= frame.x + frame.width + 1 &&
      preview.y + preview.height <= frame.y + frame.height + 1;
  }).toBe(true);
  const controls = page.getByRole('button', { name: /^(閉じる|この画像を写真に保存|この画像を共有)$/ });
  await expect(controls).toHaveCount(2);
  await expect.poll(() => controls.evaluateAll(elements => elements.every(element => {
    const box = element.getBoundingClientRect();
    return box.left >= 0 && box.right <= window.innerWidth &&
      box.top >= 0 && box.bottom <= window.innerHeight && box.height >= 48;
  }))).toBe(true);
}

async function expectSeatTextFits(scope: Locator) {
  await expect.poll(() => scope.getByTestId('seat-name').evaluateAll(elements => elements.flatMap(element => {
    const seat = element.closest('[aria-label]');
    if (!seat) return ['missing seat'];
    const text = element.getBoundingClientRect(), cell = seat.getBoundingClientRect();
    const outside = text.left < cell.left - 1 || text.right > cell.right + 1 ||
      text.top < cell.top - 1 || text.bottom > cell.bottom + 1;
    const clippedNumber = /^\d+番$/.test(element.textContent || '') &&
      (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1);
    return outside || clippedNumber ? [`${element.textContent}: ${JSON.stringify({ text, cell, clippedNumber })}`] : [];
  }))).toEqual([]);
}

test('人数・名前・固定席・抽選・回転・保存と復元', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'スタート', exact: true })).toBeVisible();
  await expectNoPageScroll(page);
  const viewportSize = page.viewportSize()!;
  const board = homeArtworkLayout(viewportSize.width, viewportSize.height);
  const title = page.getByTestId('home-title-artwork');
  await expect(title.locator('text')).toHaveCount(0);
  await expect(title.locator('path')).toHaveCount(3);
  for (let index = 0; index < titleArtwork.paths.length; index++) {
    await expect(title.locator('path').nth(index)).toHaveAttribute('d', titleArtwork.paths[index]);
    await expect(title.locator('path').nth(index)).toHaveAttribute('fill', '#f8f8f0');
  }
  const ink = await title.evaluate(element => {
    const bounds = (element as SVGSVGElement).getBBox();
    return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
  });
  expect(ink.x).toBeGreaterThan(titleArtwork.x);
  expect(ink.y).toBeGreaterThan(titleArtwork.y);
  expect(ink.x + ink.width).toBeLessThan(titleArtwork.x + titleArtwork.width);
  expect(ink.y + ink.height).toBeLessThan(titleArtwork.y + titleArtwork.height);
  expect(await page.evaluate(() => [...document.fonts].some(face =>
    face.family.replace(/["']/g, '') === 'Kazesawa-Bold' && face.status === 'loaded'))).toBe(true);
  const titleFrame = await page.getByTestId('home-blackboard-title').boundingBox();
  expect(titleFrame!.x).toBeCloseTo(board.left, 0);
  expect(titleFrame!.y).toBeCloseTo(board.top, 0);
  const textFrame = await title.boundingBox();
  expect(textFrame!.y).toBeGreaterThanOrEqual(titleFrame!.y - 1);
  expect(textFrame!.y + textFrame!.height).toBeLessThanOrEqual(titleFrame!.y + titleFrame!.height + 1);
  await expect(page.getByRole('button', { name: 'スタート', exact: true }).getByText('スタート', { exact: true }))
    .toHaveCSS('font-size', '25px');
  await expect(page.getByRole('button', { name: 'スタート', exact: true }).getByText('スタート', { exact: true }))
    .toHaveCSS('font-family', /BokutachinoGothic/);
  await expect(page.getByRole('button', { name: 'データ削除', exact: true }).getByText('データ削除', { exact: true }))
    .toHaveCSS('font-size', '18px');
  const deleteButton = await page.getByRole('button', { name: 'データ削除', exact: true }).boundingBox();
  expect(deleteButton!.x + deleteButton!.width / 2).toBeLessThan(page.viewportSize()!.width / 2);
  if (!process.env.CI) await page.screenshot({ path: testInfo.outputPath('home.png') });
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByLabel('男の人数').fill('2');
  await page.getByLabel('女の人数').fill('2');
  await expectNoPageScroll(page);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByRole('heading', { name: '席の配置' })).toBeVisible();
  await expectNoPageScroll(page);
  if (!process.env.CI) await page.screenshot({ path: testInfo.outputPath('layout.png') });
  await expect(page.getByRole('button', { name: /行.*列/ })).toHaveCount(48);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expectNoPageScroll(page);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expectNoPageScroll(page);
  await page.getByRole('button', { name: '名前の設定', exact: true }).click();
  await page.getByLabel('男1番の名前', { exact: true }).fill('太郎');
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await page.getByRole('button', { name: '席固定の設定', exact: true }).click();
  await page.getByRole('button', { name: '1行1列、男の席', exact: true }).click();
  await page.getByRole('button', { name: '1番 太郎', exact: true }).click();
  await expect(page.getByText('固定する人を選択', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByRole('heading', { name: '抽選結果' })).toBeVisible();
  await expectNoPageScroll(page);
  if (!process.env.CI) await page.screenshot({ path: testInfo.outputPath('result.png') });
  await expect(page.getByLabel('1行1列、男の席、太郎、固定', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'もう一度', exact: true }).click();
  await expect(page.getByLabel('1行1列、男の席、太郎、固定', { exact: true })).toBeVisible();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await expectNoPageScroll(page);
  await expect(page.getByLabel('1行1列、男の席、太郎、固定', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'データを保存', exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('sekigae.cross-platform.v1'))).toBeTruthy();
  await page.reload();
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await expect(page.getByLabel('男の人数', { exact: true })).toHaveValue('10');
  await expect(page.getByLabel('女の人数', { exact: true })).toHaveValue('10');
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByText('20/20', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '1行1列、男の席', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  await page.getByRole('button', { name: '前回のデータを読み込む', exact: true }).click();
  await expect(page.getByRole('heading', { name: '席の配置' })).toBeVisible();
  await expect(page.getByText('4/4', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByLabel('1行1列、男の席、太郎、固定', { exact: true })).toBeVisible();
  for (let step = 0; step < 5; step++) {
    await page.getByRole('button', { name: '戻る', exact: true }).click();
  }
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await expect(page.getByLabel('男の人数', { exact: true })).toHaveValue('10');
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByText('20/20', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '1行1列、男の席', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  await page.getByRole('button', { name: '前回のデータを読み込む', exact: true }).click();
  await expect(page.getByText('4/4', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('タイトル書体の読込失敗を標準フォントで隠さず、再試行できる', async ({ page }) => {
  await page.route('**/*Kazesawa-Bold*.ttf', route => route.abort());
  await page.goto('/');
  await expect(page.getByText('フォントを読み込めませんでした。', { exact: true })).toBeVisible();
  await expect(page.getByTestId('home-title-artwork')).toHaveCount(0);
  await page.unroute('**/*Kazesawa-Bold*.ttf');
  await page.getByRole('button', { name: '再試行', exact: true }).click();
  await expect(page.getByTestId('home-title-artwork')).toBeVisible();
  await expect(page.getByTestId('home-title-artwork').locator('path')).toHaveCount(3);
});

test('48人の名前一覧だけがスクロールし、完了ボタンは固定される', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByLabel('男の人数').fill('24');
  await page.getByLabel('女の人数').fill('24');
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '名前の設定', exact: true }).click();
  await expectNoPageScroll(page);
  const list = page.getByTestId('name-list');
  expect(await list.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await page.getByLabel('女24番の名前', { exact: true }).fill('最後の人');
  await expectNoPageScroll(page);
  await expect(page.getByRole('button', { name: '完了', exact: true })).toBeInViewport();
});

test('144人・12×12の番号、長い名前、固定表示は回転後も席内に収まりA4にも反映する', async ({ page }) => {
  const longName = '非常に長い名前'.repeat(6).slice(0, 40);
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByLabel('男の人数').fill('144');
  await page.getByLabel('女の人数').fill('0');
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByRole('button', { name: /行.*列、/ })).toHaveCount(144);
  await expect(page.getByRole('button', { name: '列を増やす', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: '行を増やす', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '名前の設定', exact: true }).click();
  await page.getByLabel('男1番の名前', { exact: true }).fill(longName);
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await page.getByRole('button', { name: '席固定の設定', exact: true }).click();
  await page.getByRole('button', { name: '1行1列、男の席', exact: true }).click();
  await page.getByRole('button', { name: `1番 ${longName}`, exact: true }).click();
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await page.getByRole('button', { name: '設定を保存', exact: true }).click();
  await expect.poll(() => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('sekigae.cross-platform.v1') || 'null');
    return saved?.version === 4 && saved.settings.people.length === 144;
  })).toBe(true);
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByRole('heading', { name: '抽選結果', exact: true })).toBeVisible();
  await expect(page.getByTestId('seat-name')).toHaveCount(144);
  await expectSeatTextFits(page.getByTestId('seat-grid'));
  await expectNoPageScroll(page);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await expectSeatTextFits(page.getByTestId('seat-grid'));
  await page.setViewportSize(viewport);
  await expectSeatTextFits(page.getByTestId('seat-grid'));
  await page.getByRole('button', { name: '写真に保存', exact: true }).click();
  await expectA4Preview(page);
  await expectSeatTextFits(page.getByTestId('export-preview'));
  await expect(page.getByTestId('export-preview').getByTestId('seat-name')).toHaveCount(144);
});

test('名前入力後、抽選せず保存して明示的に読み込み直せる', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '名前の設定', exact: true }).click();
  await page.getByLabel('男1番の名前', { exact: true }).fill('抽選前の名前');
  await page.getByRole('button', { name: '設定を保存', exact: true }).click();
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem('sekigae.cross-platform.v1');
    if (!raw) return false;
    const saved = JSON.parse(raw);
    return saved.result === null && saved.settings.people[0].name === '抽選前の名前' &&
      saved.settings.previous.every((id: unknown) => id === null);
  })).toBe(true);
  await page.reload();
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByRole('button', { name: '前回のデータを読み込む', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '名前の設定', exact: true }).click();
  await expect(page.getByLabel('男1番の名前', { exact: true })).toHaveValue('抽選前の名前');
  await expectNoPageScroll(page);
});

test('男・女・どちらでもを切り替え、混合席へ女性を固定して保存できる', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByLabel('男の人数').fill('1');
  await page.getByLabel('女の人数').fill('1');
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '1行1列、男の席', exact: true }).click();
  await page.getByRole('button', { name: '1行1列、女の席', exact: true }).click();
  await expect(page.getByRole('button', { name: '1行1列、どちらでもの席', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '1行1列、どちらでもの席', exact: true }).click();
  await expect(page.getByRole('button', { name: '1行1列、男の席', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '2行1列、女の席', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '席固定の設定', exact: true }).click();
  await page.getByRole('button', { name: '2行1列、どちらでもの席', exact: true }).click();
  await page.getByRole('button', { name: '女 1番 1番', exact: true }).click();
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await page.getByRole('button', { name: '設定を保存', exact: true }).click();
  await expect.poll(() => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('sekigae.cross-platform.v1') || 'null');
    return saved?.version === 4 && saved.settings.seats[1].gender === 'any' && saved.settings.seats[1].fixed === 'woman-1';
  })).toBe(true);
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByLabel('2行1列、どちらでもの席、1番、固定', { exact: true })).toBeVisible();
  await expectNoPageScroll(page);
});

test('行・列を増減して抽選前に保存し、読込・A4出力へ反映する', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '列を増やす', exact: true }).click();
  await page.getByRole('button', { name: '行を減らす', exact: true }).click();
  await expect(page.getByRole('button', { name: /行.*列、/ })).toHaveCount(49);
  await expect(page.getByText('20/20', { exact: true })).toBeVisible();
  await expectNoPageScroll(page);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '設定を保存', exact: true }).click();
  await expect.poll(() => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('sekigae.cross-platform.v1') || 'null');
    return saved?.version === 4 && saved.settings.columns === 7 && saved.settings.rows === 7;
  })).toBe(true);
  await page.reload();
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByRole('button', { name: '前回のデータを読み込む', exact: true }).click();
  await expect(page.getByRole('button', { name: /行.*列、/ })).toHaveCount(49);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByRole('heading', { name: '抽選結果', exact: true })).toBeVisible();
  await expectNoPageScroll(page);
  await page.getByRole('button', { name: '写真に保存', exact: true }).click();
  await expect(page.getByTestId('export-preview').getByTestId('seat-artwork')).toHaveCount(49);
  await expectA4Preview(page);
});

test('ストア撮影の40人構成と色切替の識別子を維持する', async ({ page }) => {
  await page.goto('/');
  // System-font metrics differ between CI and local Linux. Force more space
  // for the guidance text so controls cannot rely on the narrower local font.
  await page.addStyleTag({ content: '[data-testid="export-guidance"] { font-size: 18px !important; line-height: 28px !important; }' });
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByLabel('男の人数').fill('20');
  await page.getByLabel('女の人数').fill('20');
  await page.getByRole('heading', { name: '人数の設定', exact: true }).click();
  await expect(page.getByLabel('女の人数')).not.toBeFocused();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByText('40/40', { exact: true })).toBeVisible();
  await expectNoPageScroll(page);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  const color = page.getByTestId('color-switch').getByRole('switch');
  await expect(color).toBeChecked();
  await color.click();
  await expect(color).not.toBeChecked();
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByRole('heading', { name: '抽選結果', exact: true })).toBeVisible();
  await expectNoPageScroll(page);
  await page.getByRole('button', { name: '写真に保存', exact: true }).click();
  await expect(page.getByTestId('export-preview').locator('path[fill="#0c9ee6"]')).toHaveCount(20);
  await expect(page.getByTestId('export-preview').locator('path[fill="#e76b76"]')).toHaveCount(20);
  await expectA4Preview(page);
  await page.getByRole('button', { name: '閉じる', exact: true }).click();
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  await expect(color).not.toBeChecked();
  await color.click();
  await expect(color).toBeChecked();
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByRole('heading', { name: '抽選中', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '抽選結果', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'もう一度', exact: true }).click();
  await expect(page.getByRole('heading', { name: '抽選中', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '抽選結果', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '写真に保存', exact: true }).click();
  await expect(page.getByRole('heading', { name: '保存する画像', exact: true })).toBeVisible();
  await expectA4Preview(page);
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await expectA4Preview(page);
  await page.setViewportSize(viewport);
  await expectA4Preview(page);
  await expect(page.getByTestId('export-preview').getByTestId('seat-artwork')).toHaveCount(48);
  await page.getByRole('radio', { name: /白黒（枠と名前）/ }).click();
  const preview = page.getByTestId('export-preview');
  await expect(preview.getByTestId('monochrome-seat-outline')).toHaveCount(40);
  await expect(preview.locator('path')).toHaveCount(0);
  const fills = await preview.locator('rect').evaluateAll(rects => rects.map(rect => rect.getAttribute('fill')));
  expect(fills.length).toBeGreaterThan(0);
  expect(fills.every(fill => fill === '#fff')).toBe(true);
  await page.getByRole('radio', { name: /カラー/ }).click();
  await expect(preview.getByTestId('monochrome-seat-outline')).toHaveCount(0);
  await expect(preview.locator('path')).toHaveCount(96);
  await page.getByRole('radio', { name: /席を中央に寄せる/ }).click();
  await expect(page.getByTestId('export-preview').getByTestId('seat-artwork')).toHaveCount(40);
  await page.getByRole('radio', { name: /余白を減らして広げる/ }).click();
  await expect(page.getByRole('radio', { name: /余白を減らして広げる/ })).toBeChecked();
  await page.getByRole('button', { name: '閉じる', exact: true }).click();
  await page.getByRole('button', { name: '共有', exact: true }).click();
  await expect(page.getByRole('heading', { name: '共有する画像', exact: true })).toBeVisible();
  await expectA4Preview(page);
  await expect(page.getByRole('radio')).toHaveCount(5);
  for (const control of await page.getByRole('radio').all()) {
    await expect(control).toBeInViewport();
  }
  await expect(page.getByRole('button', { name: 'この画像を共有', exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: '閉じる', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: '閉じる', exact: true }).click();
});

test('席の連続切替で他の席や画面サイズは変化しない', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  const unchanged = page.getByRole('button', { name: '2行1列、男の席', exact: true });
  const before = await unchanged.boundingBox();
  await unchanged.evaluate(element => {
    const events: string[] = [];
    (window as unknown as { seatMutations: string[] }).seatMutations = events;
    new MutationObserver(records => records.forEach(record => events.push(record.type)))
      .observe(element, { attributes: true, childList: true, subtree: true, characterData: true });
  });
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: '1行1列、男の席', exact: true }).click();
    await page.getByRole('button', { name: '1行1列、席なし', exact: true }).click();
  }
  expect(await unchanged.boundingBox()).toEqual(before);
  expect(await page.evaluate(() => (window as unknown as { seatMutations: string[] }).seatMutations)).toEqual([]);
  await expectNoPageScroll(page);
});

test('遷移直後の48席はPNGの読み込みに依存せず直接描画される', async ({ page }) => {
  const seatImageRequests: string[] = [];
  page.on('request', request => {
    if (/\/(?:desk|nodesk|man|woman)[.-].*png/.test(request.url())) seatImageRequests.push(request.url());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByRole('heading', { name: '席の配置', exact: true })).toBeVisible();
  await expect(page.getByTestId('seat-artwork')).toHaveCount(48);
  expect(await page.getByTestId('seat-artwork').first().getAttribute('viewBox')).toBe('0 0 360 480');
  await expect(page.getByTestId('seat-artwork').locator('image, img')).toHaveCount(0);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await expect(page.getByTestId('seat-artwork')).toHaveCount(48);
  await page.getByRole('button', { name: '次へ', exact: true }).click();
  await page.getByRole('button', { name: '席固定の設定', exact: true }).click();
  await expect(page.getByTestId('seat-artwork')).toHaveCount(48);
  await page.getByRole('button', { name: '完了', exact: true }).click();
  await page.getByRole('button', { name: '抽選', exact: true }).click();
  await expect(page.getByRole('heading', { name: '抽選結果', exact: true })).toBeVisible();
  await expect(page.getByTestId('seat-artwork')).toHaveCount(48);
  expect(seatImageRequests).toEqual([]);
  await expectNoPageScroll(page);
});

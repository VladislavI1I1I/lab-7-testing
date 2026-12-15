const { test, expect } = require('@playwright/test');
const { button, cents, createAccount, openShop, openBasket, productRow } = require('./support/shop');
const { products, cardFor, listing, addToBasket } = require('./support/catalog');

const information = card => button(card, 'Click for more information about the product');
const dialog = page => page.locator('mat-dialog-container[role=dialog]');

async function openDetails(page, card) {
  await information(card).click();
  await expect(dialog(page)).toBeVisible();
  return dialog(page);
}

test('Т1. Карточка открывается и содержит название, описание, цену и изображение', async ({ page }) => {
  await openShop(page);
  const card = products(page).first();
  const item = await listing(card);
  const details = await openDetails(page, card);
  await expect(details.getByRole('heading', { name: item.name, exact: true })).toBeVisible();
  const description = details.locator('header h1 + div');
  await expect(description).toHaveText(/\S/);
  await expect(details.locator('.item-price')).toHaveText(/¤$/);
  expect(cents(await details.locator('.item-price').innerText())).toBe(item.price);
  const image = details.getByRole('img', { name: item.name, exact: true });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
});

test('Т2. После закрытия первой карточки вторая показывает собственные данные', async ({ page }) => {
  await openShop(page);
  const first = await listing(products(page).nth(0));
  const second = await listing(products(page).nth(1));
  expect(second.name).not.toBe(first.name);
  await openDetails(page, cardFor(page, first.name));
  await button(dialog(page), 'Close Dialog').click();
  await expect(dialog(page)).toBeHidden();
  const details = await openDetails(page, cardFor(page, second.name));
  await expect(details.getByRole('heading', { name: second.name, exact: true })).toBeVisible();
  await expect(details.getByText(first.name, { exact: true })).toHaveCount(0);
  expect(cents(await details.locator('.item-price').innerText())).toBe(second.price);
});

test('Т3. Раздел отзывов разворачивается и сворачивается', async ({ page }) => {
  await openShop(page);
  const details = await openDetails(page, cardFor(page, 'Apple Juice (1000ml)'));
  const reviews = details.getByRole('button', { name: /Reviews\s*\(/ });
  await expect(reviews).toHaveAttribute('aria-expanded', 'false');
  await reviews.click();
  await expect(reviews).toHaveAttribute('aria-expanded', 'true');
  const reportedCount = Number((await reviews.innerText()).match(/\((\d+)\)/)[1]);
  await expect(details.getByRole('article')).toHaveCount(reportedCount);
  await reviews.click();
  await expect(reviews).toHaveAttribute('aria-expanded', 'false');
});

test('Т4. Карточка доступна с клавиатуры и закрывается по Escape', async ({ page }) => {
  await openShop(page);
  const card = products(page).first();
  const { name } = await listing(card);
  await information(card).focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByRole('heading', { name, exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
});

test('Т5. Просмотр карточки и добавление того же товара в корзину', async ({ page }) => {
  await createAccount(page);
  const card = products(page).filter({ hasNot: page.locator('.ribbon') }).first();
  const item = await listing(card);
  const details = await openDetails(page, card);
  await expect(details.getByRole('heading', { name: item.name, exact: true })).toBeVisible();
  expect(cents(await details.locator('.item-price').innerText())).toBe(item.price);
  await button(details, 'Close Dialog').click();
  await addToBasket(page, item.name);
  await openBasket(page);
  const row = productRow(page, item.name);
  await expect(row.locator('.mat-column-quantity')).toHaveText('1');
  expect(cents(await row.locator('.mat-column-price').innerText())).toBe(item.price);
});

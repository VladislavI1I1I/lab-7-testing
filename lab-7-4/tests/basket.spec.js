const { test, expect } = require('@playwright/test');
const {
  basketButton, basketRows, productRow, createAccount, openBasket,
} = require('./support/shop');
const {
  products, cardFor, soldOut, expandCatalog, catalogNames, addToBasket,
} = require('./support/catalog');
const { toPayment, selectCard, reviewOrder, placeOrder, orderRows, orderLine } = require('./support/checkout');

const quantity = row => row.locator('.mat-column-quantity');
const increase = row => quantity(row).locator('button').last();
const normalStock = page => products(page).filter({ hasNot: page.locator('.ribbon') });

async function addRegularProducts(page, size) {
  const cards = normalStock(page);
  await expect(cards.nth(size - 1)).toBeVisible();
  const names = await cards.locator('.name').allTextContents();
  const chosen = names.slice(0, size).map(name => name.trim());
  for (const name of chosen) await addToBasket(page, name);
  return chosen;
}

async function confirmOrder(page, items) {
  await test.step('Подтвердить заказ и сверить состав и количество', async () => {
    await toPayment(page);
    await selectCard(page);
    await reviewOrder(page);
    await placeOrder(page);
    await expect(orderRows(page)).toHaveCount(items.length);
    for (const { name, count } of items) {
      await expect(quantity(orderLine(page, name))).toHaveText(String(count));
    }
  });
}

test.beforeEach(async ({ page }) => {
  await createAccount(page);
});

test('К1. Заказ одного товара', async ({ page }) => {
  const [name] = await addRegularProducts(page, 1);
  await openBasket(page);
  await expect(basketRows(page)).toHaveCount(1);
  await expect(quantity(productRow(page, name))).toHaveText('1');
  await confirmOrder(page, [{ name, count: 1 }]);
});

test('К2. Заказ двух единиц одного товара', async ({ page }) => {
  const [name] = await addRegularProducts(page, 1);
  await openBasket(page);
  const row = productRow(page, name);
  await increase(row).click();
  await expect(quantity(row)).toHaveText('2');
  await confirmOrder(page, [{ name, count: 2 }]);
});

test('К3. Заказ нескольких разных товаров', async ({ page }) => {
  const names = await addRegularProducts(page, 3);
  await openBasket(page);
  await expect(basketRows(page)).toHaveCount(names.length);
  for (const name of names) await expect(quantity(productRow(page, name))).toHaveText('1');
  await confirmOrder(page, names.map(name => ({ name, count: 1 })));
});

test('К4. Последнюю единицу нельзя увеличить, после заказа товар распродан', async ({ page }) => {
  await expandCatalog(page);
  const onlyOne = products(page)
    .filter({ has: page.getByText('Only 1 left', { exact: true }) })
    .filter({ hasNot: page.getByText('Best Juice Shop Salesman Artwork', { exact: true }) }).first();
  await expect(onlyOne).toBeVisible();
  const name = await onlyOne.locator('.name').innerText();
  await addToBasket(page, name);
  await openBasket(page);
  const row = productRow(page, name);
  await increase(row).click();
  await expect(page.getByText('You can order only up to 1 items of this product.', { exact: true })).toBeVisible();
  await expect(quantity(row)).toHaveText('1');
  await confirmOrder(page, [{ name, count: 1 }]);
  await expandCatalog(page);
  await expect(cardFor(page, name).getByText(soldOut, { exact: true })).toBeVisible();
});

test('К5. Итог корзины отображается с точностью до сотых', async ({ page }) => {
  await expandCatalog(page);
  const items = [];
  for (const [name, count] of [
    ['Best Juice Shop Salesman Artwork', 1], ['Apple Pomace', 2], ['Basil Smoothie', 1],
  ]) {
    items.push({ ...await addToBasket(page, name), count });
  }
  await openBasket(page);
  await increase(productRow(page, 'Apple Pomace')).click();
  await test.step('Сверить количество и цену каждой позиции', async () => {
    await expect(basketRows(page)).toHaveCount(items.length);
    for (const { name, price, count } of items) {
      const row = productRow(page, name);
      await expect(quantity(row)).toHaveText(String(count));
      await expect(row.locator('.mat-column-price')).toHaveText(`${price / 100}¤`);
    }
  });
  const total = page.locator('app-purchase-basket #price');
  const expected = items.reduce((sum, item) => sum + item.price * item.count, 0);
  const totalPattern = /^Total Price: (\d+(?:\.\d+)?)¤$/;
  await expect(total).toHaveText(totalPattern);
  const [, displayedTotal] = (await total.innerText()).match(totalPattern);
  expect(Math.round(Number(displayedTotal) * 100)).toBe(expected);
  await total.scrollIntoViewIfNeeded();
  await test.info().attach('Итог в корзине', { body: await page.screenshot(), contentType: 'image/png' });
  test.fail(true, 'Известный дефект UI v20.4.0: итог выводится без форматирования до сотых');
  await expect(total).toHaveText(`Total Price: ${(expected / 100).toFixed(2)}¤`, { timeout: 1_500 });
});

test('К6. Счётчик корзины после добавления товара', async ({ page }) => {
  await addRegularProducts(page, 3);
  await openBasket(page);
  await expect(basketRows(page)).toHaveCount(3);
  await expect(basketButton(page).locator('.fa-layers-counter')).toHaveText('3');
});

test('К7. Заказ всех доступных товаров из каталога', async ({ page }) => {
  test.setTimeout(120_000);
  const allNames = await catalogNames(page);
  const unavailable = await products(page).filter({ has: page.getByText(soldOut, { exact: true }) })
    .locator('.name').allTextContents();
  const names = allNames.filter(name => !unavailable.includes(name));
  expect(names.length).toBeGreaterThan(1);
  for (const name of names) await addToBasket(page, name);
  await openBasket(page);
  await expect(basketRows(page)).toHaveCount(names.length);
  await confirmOrder(page, names.map(name => ({ name, count: 1 })));
});

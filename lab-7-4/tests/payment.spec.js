const { test, expect } = require('@playwright/test');
const { button, createAccount, openBasket } = require('./support/shop');
const { products, listing, addToBasket } = require('./support/catalog');
const {
  cardEnding, reviewButton, walletPay, toPayment, selectCard, reviewOrder,
  placeOrder, orderLine, reviewAmount,
} = require('./support/checkout');

const money = value => `${(value / 100).toFixed(2)}¤`;
const configuredCoupon = process.env.JUICE_SHOP_COUPON;
const configuredDiscount = Number(process.env.JUICE_SHOP_COUPON_PERCENT);
if (configuredCoupon && (configuredCoupon.length !== 10 ||
    !Number.isInteger(configuredDiscount) || configuredDiscount < 1 || configuredDiscount > 99)) {
  throw new Error('Set a 10-character Juice Shop coupon and its actual percentage (1–99)');
}

async function startCheckout(page, method) {
  const card = products(page).filter({ hasNot: page.locator('.ribbon') }).first();
  const item = await listing(card);
  await addToBasket(page, item.name);
  await openBasket(page);
  const shipping = await toPayment(page, { method });
  return { ...item, shipping };
}

async function enterCoupon(page, code) {
  await page.getByText('Add a coupon', { exact: true }).click();
  await page.getByPlaceholder('Please enter your coupon code').fill(code);
  await page.locator('#applyCouponButton').click();
}

async function mockCouponDiscount(page, code, discount) {
  const couponPath = new RegExp(`^/rest/basket/\\d+/coupon/${code}$`);
  await page.route(url => couponPath.test(url.pathname), route =>
    route.fulfill({ status: 200, json: { discount } }));
}

async function expectReviewAmounts(page, { price, shipping }, discount) {
  await expect(reviewAmount(page, 'Items')).toHaveText(money(price));
  await expect(reviewAmount(page, 'Delivery')).toHaveText(money(shipping));
  await expect(reviewAmount(page, 'Promotion')).toHaveText(money(discount));
  await expect(reviewAmount(page, 'Total Price')).toHaveText(money(price + shipping - discount));
}

test.beforeEach(async ({ page }) => {
  await createAccount(page);
});

test('О1. Оплата картой без купона', async ({ page }) => {
  const item = await startCheckout(page);
  await selectCard(page);
  await reviewOrder(page);
  await expect(page.getByText(new RegExp(`Card ending in.*${cardEnding}`, 'i'))).toBeVisible();
  await expectReviewAmounts(page, item, 0);
  await placeOrder(page);
  await expect(orderLine(page, item.name)).toHaveCount(1);
});

test('О2. Карта и купон: скидка учитывается перед оплатой', async ({ page }) => {
  const item = await startCheckout(page);
  const code = configuredCoupon || 'LABCOUP040';
  const percent = configuredCoupon ? configuredDiscount : 40;
  if (!configuredCoupon) {
    test.info().annotations.push({ type: 'fixture', description: 'Ответ активации купона задан тестом' });
    await mockCouponDiscount(page, code, percent);
  }
  await test.step('Активировать купон и сверить скидку и сумму к оплате', async () => {
    await enterCoupon(page, code);
    await expect(page.getByText(`Your discount of ${percent}% will be applied during checkout.`, { exact: true }))
      .toBeVisible();
    await selectCard(page);
    await reviewOrder(page);
    const discount = Math.round(item.price * percent / 100);
    await expectReviewAmounts(page, item, discount);
  });
  if (configuredCoupon) {
    await placeOrder(page);
    await expect(orderLine(page, item.name)).toHaveCount(1);
  }
});

test('О3. При купоне 100% и бесплатной доставке к оплате ноль', async ({ page }) => {
  const item = await startCheckout(page);
  expect(item.shipping).toBe(0);
  const code = 'LABCOUP100';
  await mockCouponDiscount(page, code, 100);
  await enterCoupon(page, code);
  await expect(page.getByText(/Your discount of 100% will be applied/)).toBeVisible();
  await expect(reviewButton(page)).toBeDisabled();
  await expect(walletPay(page)).toHaveText('Pay 0.00¤');
  await walletPay(page).click();
  await expect(page.getByText('Digital Wallet', { exact: true })).toBeVisible();
  await expectReviewAmounts(page, item, item.price);
});

test('О4. Купон 100% оставляет к оплате стоимость платной доставки', async ({ page }) => {
  const item = await startCheckout(page, 'Fast Delivery');
  expect(item.shipping).toBeGreaterThan(0);
  const code = 'LABCOUP100';
  await mockCouponDiscount(page, code, 100);
  await enterCoupon(page, code);
  await expect(page.getByText(/Your discount of 100% will be applied/)).toBeVisible();
  await expect(walletPay(page)).toHaveText(`Pay ${money(item.shipping)}`);
  await expect(walletPay(page)).toBeDisabled();
  await expect(reviewButton(page)).toBeDisabled();
});

test('О5. Недействительный купон отклоняется и сумма сохраняется', async ({ page }) => {
  const item = await startCheckout(page);
  await enterCoupon(page, 'INVALID700');
  await expect(page.locator('#collapseCouponElement .error')).toHaveText(/invalid/i);
  await selectCard(page);
  await reviewOrder(page);
  await expectReviewAmounts(page, item, 0);
});

test('О6. После возврата к оплате показывается числовая сумма кошелька', async ({ page }) => {
  const item = await startCheckout(page);
  const expected = `Pay ${money(item.price + item.shipping)}`;
  await expect(walletPay(page)).toHaveText(expected);
  await selectCard(page);
  await reviewOrder(page);
  await page.goBack();
  await expect(reviewButton(page)).toBeVisible();
  await expect(walletPay(page)).toBeVisible();
  test.fail(true, 'Известный дефект UI v20.4.0: после возврата цена кошелька отображается как NaN');
  try {
    await expect(walletPay(page)).toHaveText(expected, { timeout: 2_000 });
  } catch (error) {
    await test.info().attach('Сумма на кнопке кошелька', { body: await page.screenshot(), contentType: 'image/png' });
    throw error;
  }
});

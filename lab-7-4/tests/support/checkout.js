const { expect, test } = require('@playwright/test');
const { button, cents } = require('./shop');
const { addressRow, homeAddress, saveAddress } = require('./address');

const cardHolder = 'Lab Customer';
const cardEnding = '4242';
const payButton = page => button(page, 'Complete your purchase');
const reviewButton = page => button(page, 'Proceed to review');
const paymentHeading = page => page.getByRole('heading', { name: 'My Payment Options' });
const walletPay = page => page.locator('app-payment .custom-card').getByRole('button', { name: /^Pay / });
const deliveryHeading = page => page.getByRole('heading', { name: 'Choose a delivery speed' });

async function selectAddress(page, street) {
  await addressRow(page, street).locator('mat-radio-button').click();
  await button(page, 'Continue').click();
  await expect(deliveryHeading(page)).toBeVisible();
}

async function toPayment(page, { address = homeAddress, method = 'Standard Delivery' } = {}) {
  return test.step(`Выбрать адрес и ${method}`, async () => {
    await button(page, 'Checkout').click();
    await expect(page.getByRole('heading', { name: 'Select an address' })).toBeVisible();
    await saveAddress(page, address);
    await selectAddress(page, address.Address);
    const delivery = page.locator('app-delivery-method mat-row').filter({
      has: page.getByText(method, { exact: true }),
    });
    await expect(delivery).toBeVisible();
    const shipping = cents(await delivery.locator('.mat-column-Price').innerText());
    await delivery.locator('mat-radio-button').click();
    await button(page, 'Proceed to delivery method selection').click();
    await expect(paymentHeading(page)).toBeVisible();
    return shipping;
  });
}

async function selectCard(page) {
  await test.step('Добавить тестовую карту и выбрать её для оплаты', async () => {
    const form = page.locator('app-payment-method');
    await form.getByText('Add new card', { exact: true }).click();
    await form.getByLabel('Name', { exact: true }).fill(cardHolder);
    await form.getByLabel('Card Number', { exact: true }).fill('4242424242424242');
    await form.getByLabel('Expiry Month', { exact: true }).selectOption('12');
    const year = form.getByLabel('Expiry Year', { exact: true });
    const futureYear = await year.locator('option').evaluateAll(options =>
      String(Math.max(...options.map(option => Number(option.value)))));
    await year.selectOption(futureYear);
    await form.locator('button[type=submit]').click();
    const card = form.locator('mat-row').filter({ hasText: cardEnding });
    await expect(card).toContainText(cardHolder);
    await card.locator('mat-radio-button').click();
    await expect(reviewButton(page)).toBeEnabled();
  });
}

async function reviewOrder(page) {
  await reviewButton(page).click();
  await expect(payButton(page)).toBeVisible();
}

async function placeOrder(page) {
  await payButton(page).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your purchase!' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Track Orders' })).toHaveAttribute('href', /id=[^&]+/);
}

const orderRows = page => page.locator('app-order-completion mat-row');
const orderLine = (page, name) => orderRows(page).filter({
  has: page.getByText(name, { exact: true }),
});
const reviewAmount = (page, name) => page.locator('app-order-summary table tr').filter({
  has: page.getByText(name, { exact: true }),
}).locator('td.price');

module.exports = {
  cardEnding, reviewButton, walletPay, deliveryHeading, selectAddress, toPayment, selectCard,
  reviewOrder, placeOrder, orderRows, orderLine, reviewAmount,
};

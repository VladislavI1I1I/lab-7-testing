const { randomUUID } = require('node:crypto');
const { expect, test } = require('@playwright/test');

const button = (page, name) => page.getByRole('button', { name, exact: true });
const basketButton = page => button(page, 'Show the shopping cart');
const basketRows = page => page.locator('app-purchase-basket mat-row');
const productRow = (page, name) => basketRows(page).filter({
  has: page.getByText(name, { exact: true }),
});

async function openShop(page) {
  await page.goto('/');
  const welcome = button(page, 'Close Welcome Banner');
  const catalog = page.getByRole('article').first();
  await expect(welcome.or(catalog).first()).toBeVisible();
  if (await welcome.isVisible()) await welcome.click();
  const cookies = page.getByText('Me want it!', { exact: true });
  if (await cookies.isVisible()) await cookies.click();
  await expect(catalog).toBeVisible();
}

async function login(page, { email, password }) {
  await page.goto('/#/login');
  await page.getByLabel('Text field for the login email').fill(email);
  await page.getByLabel('Text field for the login password').fill(password);
  await button(page, 'Login').click();
  await expect(basketButton(page)).toBeVisible();
  await expect(page.locator('app-product article').first()).toBeVisible();
}

async function createAccount(page) {
  const user = { email: `lab7-${randomUUID()}@example.test`, password: 'Sample!Pass1234' };
  await test.step('Зарегистрировать нового тестового покупателя и войти', async () => {
    await openShop(page);
    await page.goto('/#/register');
    await page.getByLabel('Email address field', { exact: true }).fill(user.email);
    await page.getByLabel('Field for the password', { exact: true }).fill(user.password);
    await page.getByLabel('Field to confirm the password', { exact: true }).fill(user.password);
    await page.getByLabel('Selection list for the security question').click();
    await page.getByRole('option').first().click();
    await page.getByLabel('Field for the answer to the security question').fill('Lab 7');
    await button(page, 'Button to complete the registration').click();
    await expect(page).toHaveURL(/#\/login$/);
    await login(page, user);
  });
}

async function openBasket(page) {
  await basketButton(page).click();
  await expect(page.getByRole('heading', { name: /^Your Basket/ })).toBeVisible();
}

function cents(text) {
  const value = text.trim();
  if (!/^\d+(?:\.\d{1,2})?¤$/.test(value)) throw new Error(`Unexpected money: ${text}`);
  const [whole, fraction = ''] = value.slice(0, -1).split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

module.exports = {
  button, basketButton, basketRows, productRow, openShop, createAccount, openBasket, cents,
};

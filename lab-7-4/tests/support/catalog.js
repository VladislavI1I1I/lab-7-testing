const { expect } = require('@playwright/test');
const { button, cents } = require('./shop');

const products = page => page.locator('app-product article');
const cardFor = (page, name) => products(page).filter({
  has: page.getByText(name, { exact: true }),
});
const soldOut = 'Sold Out';

async function showCatalog(page) {
  await button(page, 'Back to homepage').click();
  await expect(page.getByText('All Products', { exact: true })).toBeVisible();
  await expect(products(page).first()).toBeVisible();
}

async function expandCatalog(page) {
  await showCatalog(page);
  const pageSize = page.getByRole('combobox', { name: 'Items per page:' });
  await pageSize.press('Enter');
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible();
  const sizes = (await options.allTextContents()).map(text => Number(text.trim()));
  await page.getByRole('option', { name: String(Math.max(...sizes)), exact: true }).click();
}

async function catalogNames(page) {
  await expandCatalog(page);
  const label = page.getByRole('status').filter({ hasText: /\bof\b/ });
  await expect(label).toHaveText(/^\s*1\s*[-–]\s*(\d+)\s+of\s+\1\s*$/);
  await expect(products(page)).toHaveCount(Number((await label.innerText()).split(' of ').at(-1)));
  return (await products(page).locator('.name').allTextContents()).map(name => name.trim());
}

async function listing(card) {
  await expect(card).toBeVisible();
  return {
    name: (await card.locator('.name').innerText()).trim(),
    price: cents(await card.locator('.price').innerText()),
  };
}

async function addToBasket(page, name) {
  const card = cardFor(page, name);
  const item = await listing(card);
  await button(card, 'Add to Basket').click();
  await expect(page.locator('simple-snack-bar').filter({ hasText: `Placed ${name} into basket` })).toBeVisible();
  return item;
}

module.exports = { products, cardFor, soldOut, expandCatalog, catalogNames, listing, addToBasket };

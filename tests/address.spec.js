const { test, expect } = require('@playwright/test');
const { button, createAccount, openBasket } = require('./support/shop');
const { products, listing, addToBasket } = require('./support/catalog');
const {
  homeAddress, addressField, addressRow, addAddress, submitAddress,
  openSavedAddresses, fillAddress, saveAddress,
} = require('./support/address');
const { selectAddress, deliveryHeading } = require('./support/checkout');

const office = { ...homeAddress, Name: 'Lab Office', Address: '22 Office Street', City: 'Hamburg' };

test.beforeEach(async ({ page }) => {
  await createAccount(page);
});

test('А1. Адрес сохраняется в аккаунте после перезагрузки', async ({ page }) => {
  await openSavedAddresses(page);
  await saveAddress(page);
  await page.reload();
  const row = addressRow(page, homeAddress.Address);
  for (const value of [homeAddress.Name, homeAddress.Country, homeAddress.City, homeAddress['ZIP Code']]) {
    await expect(row).toContainText(value);
  }
});

test('А2. Второй адрес добавляется отдельной записью', async ({ page }) => {
  await openSavedAddresses(page);
  await saveAddress(page);
  await saveAddress(page, office);
  await expect(addressRow(page, homeAddress.Address)).toHaveCount(1);
  await expect(addressRow(page, office.Address)).toHaveCount(1);
  await expect(addressRow(page, office.Address)).toContainText(office.Name);
  await expect(page.getByRole('row').filter({ has: page.getByRole('cell') })).toHaveCount(2);
});

test('А3. Короткий номер не сохраняется до исправления', async ({ page }) => {
  await openSavedAddresses(page);
  await addAddress(page).click();
  await fillAddress(page, { ...homeAddress, 'Mobile Number': '3' });
  await expect(page.getByText(/^Mobile number must match/)).toBeVisible();
  await expect(submitAddress(page)).toBeDisabled();
  await addressField(page, 'Mobile Number').fill(homeAddress['Mobile Number']);
  await expect(submitAddress(page)).toBeEnabled();
  await submitAddress(page).click();
  await expect(addressRow(page, homeAddress.Address)).toBeVisible();
});

test('А4. Город обязателен, регион можно оставить пустым', async ({ page }) => {
  await openSavedAddresses(page);
  await addAddress(page).click();
  await fillAddress(page, { ...homeAddress, City: 'Berlin', State: '' });
  await addressField(page, 'City').clear();
  await addressField(page, 'City').blur();
  await expect(submitAddress(page)).toBeDisabled();
  await addressField(page, 'City').fill(homeAddress.City);
  await expect(submitAddress(page)).toBeEnabled();
  await submitAddress(page).click();
  await expect(addressRow(page, homeAddress.Address)).toBeVisible();
});

test('А5. В оформлении используется выбранный сохранённый адрес', async ({ page }) => {
  await openSavedAddresses(page);
  await saveAddress(page);
  await saveAddress(page, office);
  await button(page, 'Back to homepage').click();
  const item = await listing(products(page).filter({ hasNot: page.locator('.ribbon') }).first());
  await addToBasket(page, item.name);
  await openBasket(page);
  await button(page, 'Checkout').click();
  await expect(button(page, 'Continue')).toBeDisabled();
  await selectAddress(page, office.Address);
  await expect(deliveryHeading(page)).toBeVisible();
  await expect(page.getByText(office.Name, { exact: true })).toBeVisible();
  await expect(page.getByText(office.Address, { exact: false })).toContainText(office.City);
});

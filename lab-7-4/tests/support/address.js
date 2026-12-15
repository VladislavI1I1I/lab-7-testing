const { expect } = require('@playwright/test');
const { button } = require('./shop');

const homeAddress = {
  Name: 'Lab Customer',
  Country: 'Germany',
  'Mobile Number': '4915123456',
  'ZIP Code': '10115',
  Address: '11 Lab Street',
  City: 'Berlin',
  State: 'Berlin',
};

const addressField = (page, name) => page.getByLabel(name, { exact: true });
const addressRow = (page, street) => page.getByRole('row').filter({ hasText: street });
const addAddress = page => button(page, 'Add New Address');
const submitAddress = page => page.locator('#address-form button[type=submit]');

async function openSavedAddresses(page) {
  await button(page, 'Show/hide account menu').click();
  await page.getByRole('menuitem', { name: 'Show Orders and Payment Menu' }).click();
  await page.getByRole('menuitem', { name: 'Go to saved address page' }).click();
  await expect(page.getByRole('heading', { name: 'My saved addresses' })).toBeVisible();
}

async function fillAddress(page, values) {
  for (const [name, value] of Object.entries(values)) {
    await addressField(page, name).fill(value);
  }
}

async function saveAddress(page, values = homeAddress) {
  await addAddress(page).click();
  await fillAddress(page, values);
  await submitAddress(page).click();
  await expect(addressRow(page, values.Address)).toBeVisible();
}

module.exports = {
  homeAddress, addressField, addressRow, addAddress, submitAddress,
  openSavedAddresses, fillAddress, saveAddress,
};

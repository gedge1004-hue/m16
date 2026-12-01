import { test, expect } from '@playwright/test';

test('test', async ({ page }) => {
  await page.goto('http://192.168.0.223:22001/#/login');
  await page.getByRole('textbox', { name: 'ID' }).click();
  await page.getByRole('textbox', { name: 'ID' }).fill('T');
  await page.getByRole('textbox', { name: 'ID' }).press('CapsLock');
  await page.getByRole('textbox', { name: 'ID' }).fill('tester');
  await page.getByRole('textbox', { name: 'ID' }).press('Tab');
  await page.getByRole('textbox', { name: 'Password' }).fill('tester');
  await page.getByRole('textbox', { name: 'Password' }).press('Enter');
  await page.getByRole('menuitem', { name: 'monitoring' }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Current Zone Detail' })).toBeVisible();
  await page.getByRole('button', { name: 'Close this dialog' }).click();
  await page.locator('canvas').first().click({
    position: {
      x: 477,
      y: 142
    }
  });
});
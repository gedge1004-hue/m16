import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';

test('MON_0074 Transfer Control - Task Command Picker', async ({ page }) => {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');

    const taskRows = page.locator('.el-table-v2__row.task-info-table__row');
    const taskListRows = page.getByRole('table').last().locator('.el-table-v2__row.task-info-table__row');
    await common.deleteAllTasks();
    await expect(taskListRows).toHaveCount(0, { timeout: 30000 });
    await mapView.installCarrier(520, 340);
    await page.mouse.click(520, 340, { button: 'left' });

    const taskRow = taskRows.first();
    const taskState = taskRow.locator('.el-table-v2__cell-text').nth(6);
    await expect(taskState).toHaveText('READY');

    await taskRow.dblclick();

    const commandPicker = page.locator('.el-dialog').filter({ hasText: /Task \d+ Command Picker/ });
    await expect(commandPicker).toBeVisible();
    await expect(commandPicker.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await expect(commandPicker.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
    await expect(commandPicker.getByRole('button', { name: 'Abort', exact: true })).toBeVisible();

    await common.deleteAllTasks();
    await expect(taskListRows).toHaveCount(0, { timeout: 30000 });
});

import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';

test('MON_0177 Task List - Pause Transfer', async ({ page }) => {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    const transferControl = new TransferControl(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');

    const taskList = common.taskListTable();
    const taskRows = taskList.locator('.el-table-v2__row.task-info-table__row');
    const commandPicker = page.locator('.el-dialog').filter({ hasText: /Task \d+ Command Picker/ });

    while (await taskRows.count() > 0) {
        const rowCount = await taskRows.count();
        if (!(await commandPicker.isVisible())) {
            await taskRows.first().dblclick();
        }
        await expect(commandPicker).toBeVisible();
        await commandPicker.getByRole('button', { name: 'Abort', exact: true }).click();
        await expect.poll(() => taskRows.count(), { timeout: 30000 }).toBeLessThan(rowCount);
    }

    try {
        await mapView.installCarrierInZone('2012011');
        await mapView.clickZone('2012011');

        await expect(taskRows).toHaveCount(1);
        const taskRow = taskRows.first();
        const taskState = taskRow.locator('.el-table-v2__cell-text').nth(6);
        await expect(taskState).toHaveText('READY');

        await mapView.addJunctionInZone('2012016');
        await transferControl.changeDestination('Y');
        await expect(taskState).toHaveText('TRANSFERRING');

        await page.waitForTimeout(2000);

        await taskRow.dblclick();
        await expect(commandPicker).toBeVisible();
        await commandPicker.getByRole('button', { name: 'Pause', exact: true }).click();
        await expect(taskState).toHaveText('PAUSED');
    } finally {
        await common.popupClose();
        try {
            while (await taskRows.count() > 0) {
                const rowCount = await taskRows.count();
                if (!(await commandPicker.isVisible())) {
                    await taskRows.first().dblclick();
                }
                await expect(commandPicker).toBeVisible();
                await commandPicker.getByRole('button', { name: 'Abort', exact: true }).click();
                await expect.poll(() => taskRows.count(), { timeout: 30000 }).toBeLessThan(rowCount);
            }
        } finally {
            await common.alarmAllClear();
            await common.deleteAllTasks();
        }
    }
});

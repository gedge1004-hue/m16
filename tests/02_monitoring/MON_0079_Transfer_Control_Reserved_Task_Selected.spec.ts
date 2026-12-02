import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';

test('MON_0079 Transfer Control - Reserved Task With Selection', async ({ page }) => {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    const transferControl = new TransferControl(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');

    await common.popupClose();
    
    const taskRows = page.locator('.el-table-v2__row.task-info-table__row');
    await common.deleteAllTasks();
    try {
        await mapView.installCarrierInZone('2012011');
        await mapView.clickZone('2012011');

        const taskRow = taskRows.first();
        await expect(taskRow).toBeVisible();
        await mapView.addJunctionInZone('2012016');
        await transferControl.changeDestination('Y');
        await expect(taskRow.locator('.el-table-v2__cell-text').nth(6)).toHaveText('TRANSFERRING');

        const taskId = (await taskRow.locator('.el-table-v2__cell-text').first().innerText()).trim();
        await taskRow.click();

        const reservedTask = page.getByText(/^Reserved Task:/);
        await expect(reservedTask).toHaveText(`Reserved Task: ${taskId}`);

    
    } finally {
        // 실패해도 설치한 캐리어/Task 를 정리하여 후속 테스트 오염 방지
        await common.deleteAllTasks();
    }
});

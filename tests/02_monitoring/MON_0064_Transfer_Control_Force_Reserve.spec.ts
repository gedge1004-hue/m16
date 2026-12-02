import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';

test('MON_0064 Transfer Control - Force Reserve', async ({ page }, testInfo) => {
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
    await common.deleteAllTasks();

    try {
        await mapView.installCarrierInZone('2012011');

        const taskRow = page.locator('.el-table-v2__row.task-info-table__row').first();
        await expect(taskRow).toBeVisible();
        await mapView.clickZone('2012011');
        const taskId = (await taskRow.locator('.el-table-v2__cell-text').first().innerText()).trim();

        const mapCanvas = page.locator('.canvas-wrapper canvas').first();
        await mapView.clickZone('2012013');

        await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();
        await transferControl.forceReserve('Y');

        const reservedTask = page.getByText(/^Reserved Task:/);
        await expect(reservedTask).toHaveText(`Reserved Task: ${taskId}`);
        await mapView.hoverZone('2012013');
        await expect(reservedTask).toHaveText(`Reserved Task: ${taskId}`);
        await testInfo.attach('force-reserved-zone-details.png', {
            body: await mapCanvas.screenshot(),
            contentType: 'image/png',
        });

        const mapBox = await mapCanvas.boundingBox();
        if (!mapBox) throw new Error('Map canvas is not available');
        await page.mouse.click(Math.round(mapBox.x + 20), Math.round(mapBox.y + 20));
        await expect(mapCanvas).toHaveScreenshot('force_reserve_map.png');

    } finally {
        await common.deleteAllTasks();
    }
});

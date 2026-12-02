import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';

test('MON_0172 Warning Popup - Scroll', async ({ page }) => {
    test.setTimeout(300000);

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    const transferControl = new TransferControl(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');
    await common.deleteAllTasks();
    await mapView.miniMapOnOff('N');

    try {
        const carrierZoneIds = [
            '2012011',
            '2012012',
            '2012013',
            '2012014',
            '2012015',
            '2012016',
        ];

        for (let index = 0; index < carrierZoneIds.length; index++) {
            await mapView.installCarrierInZone(carrierZoneIds[index], index === 0);
            await common.popupClose();
        }

        const taskRows = common.taskListTable().locator('.el-table-v2__row.task-info-table__row');
        await expect(taskRows).toHaveCount(carrierZoneIds.length);
        const taskIds = await Promise.all(
            Array.from({ length: carrierZoneIds.length }, async (_, index) =>
                (await taskRows.nth(index).locator('.el-table-v2__cell-text').first().innerText()).trim(),
            ),
        );

        const warningHeader = page.locator('header.el-dialog__header', { hasText: 'Warning' });
        const warningDialog = page.locator('.el-dialog').filter({ has: warningHeader });
        const mapCanvas = page.locator('.canvas-wrapper canvas');
        const transferPanel = page.getByRole('tabpanel', { name: 'Transfer Control' });

        await mapView.addJunctionInZone('2012001');

        await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();
        const selectedTaskRow = transferPanel.locator('.el-table-v2__row.task-info-table__row');
        for (let index = 0; index < carrierZoneIds.length; index++) {
            await taskRows.nth(index).click();
            await expect(selectedTaskRow).toHaveCount(1);
            await expect(selectedTaskRow).toContainText(taskIds[index]);
            await transferControl.reverseChangeDestination('Y');
            await expect(warningDialog).toBeVisible({ timeout: 10000 });
            await expect.poll(() => warningDialog.locator('.el-dialog__body li').count())
                .toBeGreaterThanOrEqual(index + 1);

            if (index === 0) {
                const dialogBox = await warningDialog.boundingBox();
                const headerBox = await warningHeader.boundingBox();
                const panelBox = await transferPanel.boundingBox();
                const mapBox = await mapCanvas.boundingBox();
                if (!dialogBox || !headerBox || !panelBox || !mapBox) {
                    throw new Error('Warning popup geometry is unavailable');
                }

                const targetX = panelBox.x + panelBox.width - dialogBox.width - 20;
                const targetY = panelBox.y + panelBox.height - dialogBox.height - 20;
                const startX = headerBox.x + headerBox.width / 2;
                const startY = headerBox.y + headerBox.height / 2;
                await page.mouse.move(startX, startY);
                await page.mouse.down();
                await page.mouse.move(
                    startX + targetX - dialogBox.x,
                    startY + targetY - dialogBox.y,
                    { steps: 20 },
                );
                await page.mouse.up();

                await expect.poll(async () => {
                    const movedDialog = await warningDialog.boundingBox();
                    return movedDialog ? movedDialog.x > mapBox.x + mapBox.width : false;
                }).toBe(true);
            }
        }

        const warningRows = warningDialog.locator('.el-dialog__body li');
        await expect.poll(() => warningRows.count()).toBeGreaterThanOrEqual(carrierZoneIds.length);

        const popupBody = warningDialog.locator('.el-scrollbar__wrap');
        await expect.poll(
            () => popupBody.evaluate(element => element.scrollHeight > element.clientHeight),
        ).toBe(true);

        await popupBody.evaluate(element => element.scrollTo(0, element.scrollHeight));
        await expect.poll(() => popupBody.evaluate(element => element.scrollTop))
            .toBeGreaterThan(0);

        await popupBody.evaluate(element => element.scrollTo(0, 0));
        await expect.poll(() => popupBody.evaluate(element => element.scrollTop))
            .toBe(0);
    } finally {
        await common.popupClose();
        await common.deleteAllTasks();
        await common.alarmAllClear();
    }
});

import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MapView } from '@mapView';
import { MenuPage } from '@menuPage';

test('MON_0073 Transfer Control - Transfer Information Values', async ({ page }) => {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const mapView = new MapView(page);
    const menuPage = new MenuPage(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');

    await common.deleteAllTasks();
    try {
        await mapView.installCarrierInZone('2012011');
        await mapView.clickZone('2012011');
        await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();

        const transferPanel = page.getByRole('tabpanel', { name: 'Transfer Control' }).first();
        const transferList = transferPanel.getByRole('table');
        const taskRow = transferPanel.locator('.el-table-v2__row.task-info-table__row').first();
        await expect(taskRow).toBeVisible();

        const columnNames = (await transferList.getByRole('columnheader').allInnerTexts())
            .map((name) => name.trim());
        const rowCells = taskRow.getByRole('cell');
        const rowCellCount = await rowCells.count();
        const getValue = async (columnName: string) => {
            const index = columnNames.indexOf(columnName);
            expect(index, `Missing Transfer List column: ${columnName}`).toBeGreaterThanOrEqual(0);
            expect(index, `No row cell for Transfer List column: ${columnName}`).toBeLessThan(rowCellCount);
            return (await rowCells.nth(index).innerText()).trim();
        };

        await mapView.hoverZone('2012011');
        await page.waitForTimeout(1000);

        const taskId = await getValue('Task ID');
        const carrierId = await getValue('Carrier ID');
        const zoneIdFrom = await getValue('Zone ID From');
        const zoneIdTo = await getValue('Zone ID To');
        const zoneIdJunctions = await getValue('Zone ID Junctions');
        const taskState = await getValue('Task State');
        const currentLocation = await getValue('Current Location');
        const installTime = await getValue('Install Time');

        // 값이 비어 있으면 검증을 건너뛰던 조건부 단언(거짓 통과)을 필수 단언으로 변경
        expect(taskId).toMatch(/^\d+$/);
        expect(carrierId.trim()).not.toBe('');
        expect(zoneIdFrom).toMatch(/^\d+$/);
        for (const zoneId of [zoneIdTo, zoneIdJunctions]) {
            // 목적지/경유지는 READY 상태에서 미지정일 수 있으므로 값이 있을 때만 형식 확인
            if (zoneId) {
                expect(zoneId).toMatch(/^\d+$/);
            }
        }
        expect(taskState).toBe('READY');
        expect(Number.isNaN(Date.parse(installTime))).toBe(false);
        expect(currentLocation).toBe(zoneIdFrom);

    
    } finally {
        // 실패해도 설치한 캐리어/Task 를 정리하여 후속 테스트 오염 방지
        await common.deleteAllTasks();
    }
});

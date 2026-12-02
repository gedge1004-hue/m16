import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { SingleAxisControl } from '@singleAxisControl';
import { TransferControl } from '@transferControl';

test('MON_0092 Single Axis Control - Reset Releases Reserved Zone', async ({ page }) => {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    const singleAxisControl = new SingleAxisControl(page);
    const transferControl = new TransferControl(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');
    await common.deleteAllTasks();

    try {
        await mapView.installCarrierInZone('2012011');
        await mapView.clickZone('2012011');
        await mapView.clickZone('2012016');
        await transferControl.forceReserve('Y');

        const reservedTask = page.getByText(/^Reserved Task:/);
        await expect(reservedTask).not.toHaveText('Reserved Task: None');

        await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
        await singleAxisControl.selectZone('Zone_2012017 LD');
        await singleAxisControl.reset('Y');

        await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();
        await expect(reservedTask).toHaveText('Reserved Task: None');

    
    } finally {
        // 실패해도 설치한 캐리어/Task 를 정리하여 후속 테스트 오염 방지
        await common.deleteAllTasks();
    }
});

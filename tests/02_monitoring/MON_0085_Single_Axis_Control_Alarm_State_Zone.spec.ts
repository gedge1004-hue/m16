import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';
import { SingleAxisControl } from '@singleAxisControl';

test('MON_0085 Single Axis Control - Zone State After Alarm', async ({ page }) => {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    const transferControl = new TransferControl(page);
    const singleAxisControl = new SingleAxisControl(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');
    await common.deleteAllTasks();

    await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
    await singleAxisControl.selectZone('Zone_2012017 LD');
    await singleAxisControl.reset('Y');
    await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();

    try {
        // 알람은 FOUP 이 있는 Zone 에서 발생한다(사양). 기존 시나리오의 2012011(MI141 포트)은
        // Single Axis 선택 목록에 없으므로, LD Zone 인 2012012 에 FOUP 을 설치해 그 Zone 에서 알람을 발생시킨다.
        const foupZone = '2012012';
        await mapView.installCarrierInZone(foupZone);
        await mapView.clickZone(foupZone);
        await mapView.addJunctionInZone('2012016');
        await transferControl.reverseChangeDestination('Y');

        // 발생한 알람의 Location 이 FOUP Zone 인지 Alarm 탭에서 확인
        await common.popupClose();
        await page.getByRole('tab', { name: 'Alarm', exact: true }).click();
        const alarmPane = page.locator('.el-tabs')
            .filter({ has: page.getByRole('tab', { name: 'Alarm', exact: true }) })
            .locator('[role="tabpanel"]:not([aria-hidden="true"])');
        const alarmRow = alarmPane.locator('.el-table__body tbody tr.el-table__row').first();
        await expect(alarmRow, '알람이 FOUP 이 있는 Zone 에서 발생해야 함').toContainText(foupZone, { timeout: 15000 });

        await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
        await singleAxisControl.selectZone(`Zone_${foupZone} LD`);

        const singleAxisTab = page.getByRole('tabpanel', { name: 'Single Axis Control' });
        await expect(singleAxisTab.getByText('ALARM', { exact: true })).toBeVisible();

        await singleAxisControl.reset('Y');
        await expect(singleAxisTab.getByText('NORMAL', { exact: true })).toBeVisible();
    
    } finally {
        // 실패해도 설치한 캐리어/Task 와 발생시킨 알람을 정리하여 후속 테스트 오염 방지
        await common.deleteAllTasks();
        await common.alarmAllClear();
    }
});

import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';

test('MON_0067 Transfer Control - Resume All', async ({ page }) => {

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const mapView = new MapView(page);
    const menuPage = new MenuPage(page);
    const transferControl = new TransferControl(page);
    
    // await common.initializeMouseTracker();
    // GUI 진입
    await common.goto();
    // 언어 변경(US)    
    await common.changeLanguage('us');
    // 로그인 진행
    await loginPage.login('tester', 'tester');
    // Monitoring 페이지 진입
    await menuPage.navigateTo('monitoring');

    await common.popupClose();

    await mapView.installCarrier(520, 340);

    // Carrier 클릭
    await page.mouse.click(520, 340, { button: 'left' });
    
    // Task State 기존 확인
    const taskState = page.locator('.el-table-v2__cell-text').nth(6);
    await expect(taskState).toHaveText('READY');

    await mapView.addJunction(967, 385);
    
    // Chage Destination 버튼 클릭 후 팝업에서 OK 버튼 클릭
    await transferControl.changeDestination('Y');

    // Task State 변경 확인
    await expect(taskState).toHaveText('TRANSFERRING');

    // Pause All 버튼 클릭 후 팝업에서 OK 버튼 클릭
    await transferControl.pauseAll('Y');

    // Task State 변경 확인
    await expect(taskState).toHaveText('PAUSED');

    // Resume All 버튼 클릭 후 팝업에서 OK 버튼 클릭
    await transferControl.resumeAll('Y');

    // Task State 변경 확인
    await expect(taskState).toHaveText('TRANSFERRING');

    await common.deleteAllTasks();
    
});

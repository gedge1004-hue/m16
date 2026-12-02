import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';

test('MON_0059 Map View - Clear', async ({ page }) => {

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const mapView = new MapView(page);
    const menuPage = new MenuPage(page);
    
    // GUI 진입
    await common.goto();
    // 언어 변경(US)    
    await common.changeLanguage('us');
    // 로그인 진행
    await loginPage.login('tester', 'tester');
    // Monitoring 페이지 진입
    await menuPage.navigateTo('monitoring');

    try {
        await mapView.installCarrierInZone('2012011');

        // // Carrier 클릭
        await mapView.clickZone('2012011');

        await mapView.addJunctionInZone('2012016');

        await mapView.setDestinationInZone('2012016');

        await mapView.clear('2012016');

    
    } finally {
        // 실패해도 설치한 캐리어/Task 를 정리하여 후속 테스트 오염 방지
        await common.deleteAllTasks();
    }
});

import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';

test('MON_0053 Map View - Mini Map Close', async ({ page }, testInfo) => {

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    
    //마우스 트래커
    // await common.initializeMouseTracker();

    // GUI 진입
    await common.goto();
    // 언어 변경(US)    
    await common.changeLanguage('us');
    // 로그인 진행
    await loginPage.login('tester', 'tester');
    // Monitoring 페이지 진입
    await menuPage.navigateTo('monitoring');

    await mapView.miniMapOnOff('N');

    // 기존에는 단언이 없어 항상 통과 → 미니맵 영역(캔버스 우하단) 스크린샷으로 실제 상태 검증
    const mapCanvas = page.locator('.canvas-wrapper canvas').first();
    const box = await mapCanvas.boundingBox();
    if (!box) throw new Error('Map canvas is not available');
    await page.mouse.move(Math.round(box.x + 10), Math.round(box.y + 10));
    await expect(page).toHaveScreenshot('mini_map_closed.png', {
        clip: { x: Math.round(box.x + box.width - 300), y: Math.round(box.y + box.height - 160), width: 300, height: 160 },
        maxDiffPixelRatio: 0.05,
    });

    await common.deleteAllTasks();
});

import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';

test('MON_0047 Map View - FOUP 선택', async ({ page }) => {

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

    await common.popupClose();

    await mapView.miniMapOnOff('N');

    try {
        await mapView.installCarrier(607, 340);

        await mapView.searchZone('2012001');
        
        // 1. 빈 공간 클릭으로 Search Zone 포커스 해제
        await page.mouse.click(200, 340, { button: 'left' });
        await page.waitForTimeout(300);
        
        const mapCanvas = page.locator('canvas').first();
        const mapBox = await mapCanvas.boundingBox();
        if (!mapBox) throw new Error('Map canvas is not available');

        // 캔버스 정중앙 좌표 계산
        const centerX = Math.round(mapBox.x + mapBox.width / 2);
        const centerY = Math.round(mapBox.y + mapBox.height / 2);

        const clipSize = 100;
        const centerZoneClip = {
            x: Math.round(centerX - clipSize / 2),
            y: Math.round(centerY - clipSize / 2),
            width: clipSize,
            height: clipSize,
        };

        // 2. 사각형 모서리(centerZoneClip.x)가 아닌 정중앙(centerX, centerY)을 클릭
        await page.mouse.click(centerX, centerY, { button: 'left' });
        await page.waitForTimeout(300);

        // 3. 가운데 존 영역만 캡처하여 기준 스냅샷('foup_선택_zone.png')과 픽셀 비교
        const zoneScreenshot = await page.screenshot({ clip: centerZoneClip });
        expect(zoneScreenshot).toMatchSnapshot('foup_선택_zone.png', {
            maxDiffPixelRatio: 0.02, // 미세한 렌더링 오차(2%) 허용
        });
    } finally {
        await common.popupClose();
        await common.deleteAllTasks();
    }
});

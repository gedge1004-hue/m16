import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';

test('MON_0046 Map View - FOUP 미선택', async ({ page }) => {

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    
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
        await mapView.installCarrier(520, 340);

        await mapView.searchZone('2012011');
        
        await page.mouse.click(200, 340, { button: 'left' });
        
        const mapCanvas = page.locator('canvas').first();
        const mapBox = await mapCanvas.boundingBox();
        if (!mapBox) throw new Error('Map canvas is not available');

        const clipSize = 100;
        const centerZoneClip = {
            x: Math.round(mapBox.x + (mapBox.width - clipSize) / 2),
            y: Math.round(mapBox.y + (mapBox.height - clipSize) / 2),
            width: clipSize,
            height: clipSize,
        };

        // 가운데 존 영역만 캡처하여 기준 스냅샷('center-zone.png')과 픽셀 비교
        const zoneScreenshot = await page.screenshot({ clip: centerZoneClip });
            expect(zoneScreenshot).toMatchSnapshot('foup_미선택_zone.png', {
            maxDiffPixelRatio: 0.02, // 미세한 렌더링 오차(2%) 허용
        });
    } finally {
        await common.popupClose();
        await common.deleteAllTasks();
    }
    
});

import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';

test('MON_0048 Map View - Zoom IN', async ({ page }) => {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);

    // GUI 진입 및 로그인
    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');

    // 이전 테스트 잔여 태스크/팝업 정리 (깨끗한 맵 상태 보장)
    await common.popupClose();
    await common.deleteAllTasks();

    // Canvas 요소 지정 및 대기
    const mapCanvas = page.locator('.canvas-wrapper canvas');
    await mapCanvas.waitFor({ state: 'visible' });

    const box = await mapCanvas.boundingBox();
    if (!box) throw new Error('지도 Canvas 영역을 찾을 수 없습니다.');

    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;

    // 줌인 전 화면 캡처
    const beforeZoom = await mapCanvas.screenshot();

    // 지도 중심 클릭 후 마우스 휠로 줌인
    await page.mouse.move(centerX, centerY);
    await page.mouse.click(centerX, centerY);
    await page.mouse.wheel(0, -400);

    // 캔버스 그래픽 안정화 대기
    await page.waitForTimeout(3000);

    // 1. 실제로 줌인이 되어 화면이 변했는지 확인
    const afterZoom = await mapCanvas.screenshot();
    expect(afterZoom.equals(beforeZoom)).toBe(false);

    // 2. 기준 스냅샷과 픽셀 비교
    await expect(mapCanvas).toHaveScreenshot('map_zoom_in.png', {
        maxDiffPixelRatio: 0.05,
    });
});

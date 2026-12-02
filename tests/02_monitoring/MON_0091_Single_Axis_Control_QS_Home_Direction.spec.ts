import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { SingleAxisControl } from '@singleAxisControl';
import { MapView } from '@mapView';
// Buffer.equals(바이트 완전일치) 대신 픽셀 차이 비율로 판정 (렌더링 미세 차이로 인한 오판 방지)
import { pixelDiffRatio, captureStable } from '@imageCompare';

test('MON_0091 Single Axis Control - Restore QS Home Direction', async ({ page }) => {
    test.setTimeout(90000);

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const singleAxisControl = new SingleAxisControl(page);
    const mapView = new MapView(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');
    await common.deleteAllTasks();

    await mapView.miniMapOnOff('N');

    await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
    await singleAxisControl.selectZone('Zone_2012019 QS');

    const singleAxisTab = page.getByRole('tabpanel', { name: 'Single Axis Control' });
    const mapCanvas = page.locator('.canvas-wrapper canvas');
    const searchZoneInput = page.locator('.el-input__inner').first();
    await searchZoneInput.fill('2012019');
    await page.locator('.el-button.is-circle').click();
    await page.waitForTimeout(1000);

    const mapBox = await mapCanvas.boundingBox();
    if (!mapBox) {
        throw new Error('Map canvas is not available');
    }
    const targetZoneClip = {
        x: Math.round(mapBox.x + mapBox.width / 2 - 35),
        y: Math.round(mapBox.y + mapBox.height / 2 - 35),
        width: 70,
        height: 70,
    };
    const captureTargetZone = () => page.screenshot({ clip: targetZoneClip });

    // 이전 테스트가 QS 를 N90 등으로 남겨도 동일한 출발 상태가 되도록 QS Move > Home 으로 먼저 정렬
    // (Home 버튼은 QS 방향을 복귀시키지 않음 — 리포트 '사양 확인 필요' 항목)
    await singleAxisControl.moveQs('Home', 'Y');
    await expect(singleAxisTab.getByText('STAND_STILL', { exact: true })).toBeVisible({ timeout: 30000 });
    await singleAxisControl.home('Y');
    const homeDirectionMap = await captureStable(page, captureTargetZone);
    expect(homeDirectionMap).toMatchSnapshot('qs-home-direction.png', { maxDiffPixelRatio: 0.02 });
    let homeDirectionRestored = false;

    try {
        await singleAxisControl.moveQs('N90', 'Y');
        await expect.poll(
            async () => (await pixelDiffRatio(page, await captureTargetZone(), homeDirectionMap)) < 0.01,
            { timeout: 10000 },
        ).toBe(false);

        await singleAxisControl.home('Y');
        await expect(singleAxisTab.locator('.el-select')).toContainText('Zone_2012019 QS');
        await expect.poll(
            async () => (await pixelDiffRatio(page, await captureTargetZone(), homeDirectionMap)) < 0.01,
            { timeout: 20000 },
        ).toBe(true);
        homeDirectionRestored = true;
    } finally {
        if (!homeDirectionRestored) {
            const qsMoveCommand = page.getByRole('dialog', { name: 'QS Move Command', exact: true });
            if (await qsMoveCommand.isVisible()) {
                await qsMoveCommand.getByRole('button', { name: 'Cancel', exact: true }).click({ timeout: 3000 });
            }
            await singleAxisTab.getByRole('button', { name: 'Stop', exact: true }).click({ timeout: 3000 });
            // 후속 QS 테스트 오염 방지: 방향을 Home 으로 원복
            await singleAxisControl.moveQs('Home', 'Y').catch(e => console.warn('QS Home 원복 실패:', e));
        }
    }
});

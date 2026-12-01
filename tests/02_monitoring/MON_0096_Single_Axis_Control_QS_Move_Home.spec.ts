import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { SingleAxisControl } from '@singleAxisControl';

test('MON_0096 Single Axis Control - QS Move Home', async ({ page }, testInfo) => {
    test.setTimeout(90000);

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const singleAxisControl = new SingleAxisControl(page);

    // 우측 상태 패널의 STAND_STILL 배지 Locator
    const standStillStatus = page.getByText('STAND_STILL', { exact: true });

    await test.step('1. 로그인 및 Monitoring 메뉴 이동', async () => {
        await common.goto();
        await common.changeLanguage('us');
        await loginPage.login('tester', 'tester');
        await menuPage.navigateTo('monitoring');
        await common.deleteAllTasks();
    });

    const targetZoneClip = await test.step('2. Zone 검색 및 캡처 영역 설정', async () => {
        await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
        await singleAxisControl.selectZone('Zone_2012019 QS');

        const mapCanvas = page.locator('.canvas-wrapper canvas');
        const searchZoneInput = page.locator('.el-input__inner').first();
        await searchZoneInput.fill('2012019');
        await page.locator('.el-button.is-circle').click();
        await page.waitForTimeout(1000);

        const mapBox = await mapCanvas.boundingBox();
        if (!mapBox) {
            throw new Error('Map canvas is not available');
        }

        return {
            x: Math.round(mapBox.x + mapBox.width / 2 - 35),
            y: Math.round(mapBox.y + mapBox.height / 2 - 35),
            width: 70,
            height: 70,
        };
    });

    const captureTargetZone = () => page.screenshot({ clip: targetZoneClip });

    const homeDirectionMap = await test.step('3. 초기 Home 위치 설정 및 기준 이미지 캡처', async () => {
        await singleAxisControl.home('Y');
        await expect(standStillStatus).toBeVisible({ timeout: 20000 });
        await page.waitForTimeout(300); // 캔버스 최종 프레임 렌더링 반영 대기

        const baseline = await captureTargetZone();
        await testInfo.attach('1_baseline_home.png', { body: baseline, contentType: 'image/png' });
        return baseline;
    });

    let homeDirectionRestored = false;
    let latestCapturedMap: Buffer | null = null;

    try {
        await test.step('4. N90 이동 완료(STAND_STILL) 후 방향 변경 확인', async () => {
            await singleAxisControl.moveQs('N90', 'Y');

            // 이동이 시작되었다가 다시 STAND_STILL 상태가 될 때까지 대기
            await expect(standStillStatus).toBeHidden({ timeout: 5000 }).catch(() => {});
            await expect(standStillStatus).toBeVisible({ timeout: 20000 });
            await page.waitForTimeout(300);

            latestCapturedMap = await captureTargetZone();
            expect(latestCapturedMap.equals(homeDirectionMap)).toBe(false);
        });

        await test.step('5. Home 이동 완료(STAND_STILL) 후 기준 이미지와 일치 확인', async () => {
            await singleAxisControl.moveQs('Home', 'Y');

            // 이동이 시작되었다가 다시 STAND_STILL 상태가 될 때까지 대기
            await expect(standStillStatus).toBeHidden({ timeout: 5000 }).catch(() => {});
            await expect(standStillStatus).toBeVisible({ timeout: 20000 });
            await page.waitForTimeout(300);

            latestCapturedMap = await captureTargetZone();
            expect(latestCapturedMap.equals(homeDirectionMap)).toBe(true);
            homeDirectionRestored = true;
        });
    } catch (error) {
        if (latestCapturedMap) {
            await testInfo.attach('2_failed_clip.png', { body: latestCapturedMap, contentType: 'image/png' });
        }
        throw error;
    } finally {
        if (!homeDirectionRestored) {
            try {
                await singleAxisControl.home('Y');
            } catch (cleanupError) {
                console.warn('Failed to restore home position during cleanup:', cleanupError);
            }
        }
    }
});

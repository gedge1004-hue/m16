import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { SingleAxisControl } from '@singleAxisControl';
import { MapView } from '@mapView';
// Buffer.equals(바이트 완전일치) 대신 픽셀 차이 비율로 판정 (렌더링 미세 차이로 인한 오판 방지)
import { pixelDiffRatio, captureStable } from '@imageCompare';

test('MON_0096 Single Axis Control - QS Move Home', async ({ page }, testInfo) => {
    test.setTimeout(90000);

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const singleAxisControl = new SingleAxisControl(page);
    const mapView = new MapView(page);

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
        // 미니맵이 열려 있으면 비교 영역(70x70)을 덮어 실시간 변화가 섞이므로 닫고 비교
        await mapView.miniMapOnOff('N');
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
        await singleAxisControl.moveQs('Home', 'Y');  // Home 버튼은 QS 방향을 바꾸지 않으므로 Move>Home 사용
        await expect(standStillStatus).toBeVisible({ timeout: 20000 });
        // 회전 완료 후 화면이 2초간 변하지 않을 때 기준 이미지로 확정 (이동 시작 전 캡처 방지)
        const baseline = await captureStable(page, captureTargetZone);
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

            // STAND_STILL 배지가 이동 시작 전에도 보일 수 있어(숨김 대기 실패를 무시) 1회 캡처는 타이밍에 취약
            // → 일정 시간 동안 재캡처하며 판정 (swallowed .catch 로 인한 조기 캡처 보완)
            await expect.poll(async () => {
                latestCapturedMap = await captureTargetZone();
                return (await pixelDiffRatio(page, latestCapturedMap, homeDirectionMap)) < 0.01;
            }, { message: '방향이 Home 과 달라져야 함', timeout: 20000 }).toBe(false);
        });

        await test.step('5. Home 이동 완료(STAND_STILL) 후 기준 이미지와 일치 확인', async () => {
            await singleAxisControl.moveQs('Home', 'Y');

            // 이동이 시작되었다가 다시 STAND_STILL 상태가 될 때까지 대기
            await expect(standStillStatus).toBeHidden({ timeout: 5000 }).catch(() => {});
            await expect(standStillStatus).toBeVisible({ timeout: 20000 });
            await page.waitForTimeout(300);

            // STAND_STILL 배지가 이동 시작 전에도 보일 수 있어(숨김 대기 실패를 무시) 1회 캡처는 타이밍에 취약
            // → 일정 시간 동안 재캡처하며 판정 (swallowed .catch 로 인한 조기 캡처 보완)
            await expect.poll(async () => {
                latestCapturedMap = await captureTargetZone();
                return (await pixelDiffRatio(page, latestCapturedMap, homeDirectionMap)) < 0.01;
            }, { message: '방향이 Home 기준 이미지로 복귀해야 함', timeout: 20000 }).toBe(true);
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
                await singleAxisControl.moveQs('Home', 'Y');  // Home 버튼은 QS 방향을 바꾸지 않으므로 Move>Home 사용
            } catch (cleanupError) {
                console.warn('Failed to restore home position during cleanup:', cleanupError);
            }
        }
    }
});

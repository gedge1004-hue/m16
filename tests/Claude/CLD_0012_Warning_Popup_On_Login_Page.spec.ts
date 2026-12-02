import { test, expect, Page } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';

/**
 * [결함 재현] 알람 Warning 팝업 표시 오류
 * 1) 로그아웃(미인증) 상태의 로그인 화면에도 Warning 팝업과 알람 상세(Zone/사유)가 표시됨
 *    - 운영 정보 노출 + 팝업이 Login 버튼 클릭을 가로막음(기존 자동화 MON_0175 실패 원인)
 * 2) 활성 알람 1건인데 페이지 로드 시 AlarmInfosRsp 가 2회 수신되어 팝업에 같은 알람이 중복 표시됨
 * 알람 발생 방법: 2012011 캐리어 설치 → 2012016 Junction → Reverse Change Destination
 *   ("Can not find path in zone[2012011]", 코드 19010)
 */
async function raiseAlarm(page: Page) {
    const mapView = new MapView(page);
    await mapView.installCarrierInZone('2012011');
    await mapView.clickZone('2012011');
    await mapView.addJunctionInZone('2012016');
    await new TransferControl(page).reverseChangeDestination('Y');
    const warning = page.locator('header.el-dialog__header', { hasText: 'Warning' });
    await expect(warning, '재현 전제: 알람 Warning 팝업 발생').toBeVisible({ timeout: 15000 });
}

test.describe('CLD_0012 Warning 팝업 표시 범위/중복', () => {
    test.describe.configure({ timeout: 360000 });

    test.beforeEach(async ({ page }) => {
        const common = new Common(page);
        await common.goto();
        await common.changeLanguage('us');
        await new LoginPage(page).login('tester', 'tester');
        await new MenuPage(page).navigateTo('monitoring');
        await common.popupClose();
        await common.deleteAllTasks();
        await common.alarmAllClear();
        await raiseAlarm(page);
        await common.popupClose();
    });

    test.afterEach(async ({ page }) => {
        // 재현 중 발생시킨 알람/Task 정리 (로그아웃 상태로 끝난 경우에만 재로그인)
        const common = new Common(page);
        await common.goto();
        if (page.url().includes('login')) {
            await new LoginPage(page).login('tester', 'tester');
        }
        await new MenuPage(page).navigateTo('monitoring');
        await common.popupClose();
        await common.deleteAllTasks();
        await common.alarmAllClear();
    });

    test('CLD_0012-1 로그아웃 상태 로그인 화면에는 알람 팝업이 표시되지 않아야 함', async ({ page }) => {
        test.info().annotations.push({ type: 'defect', description: '미인증 로그인 화면에 알람 상세 노출' });
        await new MenuPage(page).navigateTo('home');
        await new LoginPage(page).logout();
        await page.reload();
        await expect(page).toHaveURL(/#\/login/);
        await expect(page.getByRole('button', { name: 'Login', exact: true })).toBeVisible();

        const warning = page.locator('header.el-dialog__header', { hasText: 'Warning' });
        // 팝업이 늦게 뜰 수 있으므로 잠시 관찰
        const shown = await warning.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
        if (shown) {
            await page.screenshot({ path: test.info().outputPath('login-page-warning.png') });
        }
        expect(shown, '로그인 전 화면에 알람 Warning 팝업(Zone/사유 포함)이 표시됨').toBe(false);
    });

    test('CLD_0012-2 동일 알람은 Warning 팝업에 1회만 표시되어야 함', async ({ page }) => {
        test.info().annotations.push({ type: 'defect', description: '페이지 로드 시 같은 알람이 팝업에 중복 표시' });
        await page.reload();
        const dialog = page.locator('.el-dialog').filter({ has: page.locator('header.el-dialog__header', { hasText: 'Warning' }) });
        await expect(dialog).toBeVisible({ timeout: 10000 });
        await expect(dialog.locator('.el-dialog__body')).toContainText('Can not find path');
        await page.waitForTimeout(2000); // 중복 수신(2회) 반영 대기

        const items = (await dialog.locator('.el-dialog__body').innerText())
            .split('\n').map(t => t.trim()).filter(t => /Can not find path/.test(t));
        console.log('Warning 팝업 항목:', items);
        expect(items.length, `활성 알람 1건이 팝업에 ${items.length}건으로 중복 표시됨`).toBe(new Set(items).size);
    });
});

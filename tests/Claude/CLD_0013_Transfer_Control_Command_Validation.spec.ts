import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { WsSpy } from '@wsSpy';

/**
 * [결함 재현] Transfer Control 명령 버튼 입력 검증 불일치
 * 1) Reinstall: Task 미선택 상태에서도 확인창이 뜨고, OK 시 taskID="" 인
 *    SingalGUIMsgTransferChangeNtf(ChangeCommand=10)가 서버로 전송됨
 *    (Change Destination / Transfer to Default / Force Reserve 는 "Please select a task." 로 차단)
 * (참고) Force Abort 는 빈 값/문자 입력 시 검증 안내가 정상 표시됨을 확인하여 결함에서 제외
 * ※ 재현 중 실제 명령이 반영되지 않도록 TransferChangeNtf 는 WsSpy 로 차단한다.
 */
test.describe('CLD_0013 Transfer Control Reinstall 입력 검증', () => {
    let spy: WsSpy;

    test.beforeEach(async ({ page }) => {
        spy = new WsSpy(page);
        await spy.attach('intercept');
        spy.block('SingalGUIMsgTransferChangeNtf');
        const common = new Common(page);
        await common.goto();
        await common.changeLanguage('us');
        await new LoginPage(page).login('tester', 'tester');
        await new MenuPage(page).navigateTo('monitoring');
        await common.popupClose();
        await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();
    });

    test('CLD_0013-1 Task 미선택 Reinstall 은 다른 명령과 같이 차단되어야 함', async ({ page }) => {
        test.info().annotations.push({ type: 'defect', description: 'Task 미선택 Reinstall 시 빈 taskID 명령 전송' });

        // 대조군: Change Destination 은 미선택 시 안내 후 차단
        await page.getByRole('button', { name: 'Change Destination', exact: true }).click();
        await expect(page.locator('.el-message').filter({ hasText: 'Please select a task.' })).toBeVisible();

        const since = Date.now();
        await page.getByRole('button', { name: 'Reinstall', exact: true }).click();
        const confirm = page.locator('.el-dialog:visible').filter({ hasText: 'Task Reinstall' });
        if (await confirm.isVisible().catch(() => false)) {
            await confirm.getByRole('button', { name: 'OK', exact: true }).click();
        }
        // 차단 안내가 뜨거나(기대 동작) 명령이 전송될(결함) 시간을 확보
        const blockedMessage = page.locator('.el-message').filter({ hasText: 'Please select a task.' });
        await expect.poll(async () => spy.sentData('SingalGUIMsgTransferChangeNtf', since).length > 0
            || await blockedMessage.count() > 0, { timeout: 5000 }).toBe(true);

        const sent = spy.sentData('SingalGUIMsgTransferChangeNtf', since);
        console.log('전송된 Reinstall 요청(차단됨):', JSON.stringify(sent));
        expect(sent.filter(d => d.taskID === ''), 'Task 미선택인데 taskID="" Reinstall 명령이 전송됨').toEqual([]);
    });
});

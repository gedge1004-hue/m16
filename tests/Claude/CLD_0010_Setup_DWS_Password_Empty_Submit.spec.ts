import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { Setup } from '@setup';
import { WsSpy } from '@wsSpy';

/**
 * [결함 재현 - 심각] Setup > Service > DWS Password 를 빈 값으로 Submit 가능
 * - 확인 팝업/입력 검증 없이 {"Password":""} 가 SingalGUIMsgSetupDWSPasswordReq 로 전송
 * - 서버는 "DB password has been updated." 로 응답 → DB 비밀번호가 빈 값으로 변경될 위험
 * ※ 재현 중 실제 비밀번호가 바뀌지 않도록 해당 요청은 WsSpy 로 차단한다.
 */
test('CLD_0010 DWS Password 빈 값 Submit 차단', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: '빈 DB 비밀번호가 확인/검증 없이 전송' });
    const spy = new WsSpy(page);
    await spy.attach('intercept');
    spy.block('SingalGUIMsgSetupDWSPasswordReq');

    const common = new Common(page);
    await common.goto();
    await common.changeLanguage('us');
    await new LoginPage(page).login('tester', 'tester');

    const setup = new Setup(page);
    await setup.open('Service');
    const submit = setup.pane('Service').getByRole('button', { name: 'Submit', exact: true });

    // 기대: 빈 값이면 Submit 비활성 또는 검증/확인 단계가 있어야 하며, 빈 비밀번호 요청은 전송되지 않아야 함
    if (await submit.isEnabled()) {
        const since = Date.now();
        await setup.submitDwsPassword('');
        const confirmDialog = page.locator('.el-message-box:visible');
        await expect.poll(async () => spy.sentData('SingalGUIMsgSetupDWSPasswordReq', since).length > 0
            || (await confirmDialog.count()) > 0
            || (await page.locator('.el-form-item__error, .el-message--error, .el-message--warning').count()) > 0,
            { timeout: 5000 }).toBe(true);
        if (await confirmDialog.count()) {
            await confirmDialog.getByRole('button', { name: /Cancel/i }).click();
        }
        const sent = spy.sentData('SingalGUIMsgSetupDWSPasswordReq', since);
        console.log('전송된 요청(차단됨):', JSON.stringify(sent));
        expect(sent.filter(d => d.Password === ''), '빈 DB 비밀번호 변경 요청이 서버로 전송됨').toEqual([]);
    }
    await expect(submit, '빈 비밀번호 상태에서 Submit 버튼이 활성화되어 있음').toBeDisabled();
});

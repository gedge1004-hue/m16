import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { Setup } from '@setup';
import { WsSpy } from '@wsSpy';

/**
 * [결함 재현] Setup > Stay Too Long - 음수 값 입력 검증 및 결과 피드백 없음
 * - Update 클릭 시 '-5' 가 그대로 SingalGUIMsgSetupModifyReq 로 서버에 전송됨(클라이언트 검증 없음)
 * - 성공/실패 메시지 모두 없음 (정상값 저장 시에도 피드백 없음)
 * - 수정한 필드만 문자열("-5"), 나머지 필드는 숫자로 전송(타입 불일치)
 * ※ 재현 중 실제 설정이 바뀌지 않도록 해당 요청은 WsSpy 로 차단한다.
 */
test('CLD_0009 Stay Too Long 음수 값은 클라이언트에서 차단', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: '음수 Timeout 이 검증 없이 서버로 전송' });
    const spy = new WsSpy(page);
    await spy.attach('intercept');
    spy.block('SingalGUIMsgSetupModifyReq');

    const common = new Common(page);
    await common.goto();
    await common.changeLanguage('us');
    await new LoginPage(page).login('tester', 'tester');

    const setup = new Setup(page);
    await setup.open('Stay Too Long');
    const since = Date.now();
    await setup.updateStayTooLong(0, '-5');

    const validationShown = page.locator('.el-message--error, .el-message--warning, .el-form-item__error');
    await expect.poll(async () => (await validationShown.count()) > 0
        || spy.sentData('SingalGUIMsgSetupModifyReq', since).length > 0, { timeout: 5000 }).toBe(true);

    const sent = spy.sentData('SingalGUIMsgSetupModifyReq', since);
    console.log('전송된 요청(차단됨):', JSON.stringify(sent));
    expect.soft(await validationShown.count(), '음수 입력에 대한 검증 메시지가 없음').toBeGreaterThan(0);
    expect(sent, '음수 Timeout 값이 검증 없이 서버로 전송됨').toEqual([]);
});

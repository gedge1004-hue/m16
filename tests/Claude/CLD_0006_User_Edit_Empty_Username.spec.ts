import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { UserManagement } from '@userManagement';

/**
 * [결함 재현] User Management 인라인 Edit - Username 빈 값 저장 시 검증/오류 안내 없음 + 화면/서버 불일치
 * - Save 후 화면에는 빈 Username 으로 표시(성공처럼 보임), 오류 메시지 없음
 * - 메뉴 재진입 시 이전 Username 이 그대로 표시 → 서버는 저장하지 않음(조용한 실패)
 */
const USER_ID = 'qaclaude01';
const PASSWORD = 'QaPass123!';
const ORIGINAL_NAME = 'QA Claude';

test('CLD_0006 Username 빈 값 저장 시 오류 안내 또는 저장 차단', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: '빈 Username 저장 시 UI 는 성공 표시, 서버는 미반영' });
    const common = new Common(page);
    const users = new UserManagement(page);

    await common.goto();
    await common.changeLanguage('us');
    await new LoginPage(page).login('tester', 'tester');
    await users.open();
    await users.deleteUser(USER_ID); // 이전 실행 잔여 데이터 정리

    try {
        await users.addUser(USER_ID, PASSWORD, ORIGINAL_NAME);
        expect(await users.username(USER_ID)).toBe(ORIGINAL_NAME);

        await users.editUsername(USER_ID, '');
        const shownAfterSave = await users.username(USER_ID);
        const errorShown = await page.locator('.el-message--error, .el-form-item__error').count();

        await users.reopen();
        const persisted = await users.username(USER_ID);
        console.log(`저장 직후 표시='${shownAfterSave}', 오류표시=${errorShown}, 재진입 후='${persisted}'`);

        // 빈 값 저장을 허용하지 않는다면 오류를 안내해야 하고, 허용한다면 서버에도 반영되어야 함
        expect.soft(errorShown, '빈 Username 저장 시 오류 안내가 표시되지 않음').toBeGreaterThan(0);
        expect(shownAfterSave, '저장 직후 화면 값과 서버 저장 값이 불일치(조용한 실패)').toBe(persisted);
    } finally {
        await users.reopen();
        await users.deleteUser(USER_ID);
    }
});

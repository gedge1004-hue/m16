import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { UserManagement } from '@userManagement';

/**
 * [결함 재현] User Management 'Last Updated' 시간대 불일치
 * - 저장 직후 표시: UTC (예: 07:38:25)
 * - 메뉴 재진입/새로고침 후 표시: 로컬 KST (예: 16:38:23) → 동일 데이터가 9시간 차이로 표시
 */
const USER_ID = 'qaclaude02';
const PASSWORD = 'QaPass123!';

function toEpoch(text: string): number {
    const m = text.match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
    if (!m) throw new Error(`시간 형식을 해석할 수 없습니다: ${text}`);
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

test('CLD_0007 Last Updated 가 저장 직후와 재진입 후 동일한 시간대로 표시', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: '저장 직후 UTC, 재조회 시 로컬시간 표시' });
    const common = new Common(page);
    const users = new UserManagement(page);

    await common.goto();
    await common.changeLanguage('us');
    await new LoginPage(page).login('tester', 'tester');
    await users.open();
    await users.deleteUser(USER_ID);

    try {
        await users.addUser(USER_ID, PASSWORD, 'QA TZ');
        await users.editUsername(USER_ID, 'QA TZ Edited');
        const shownAfterSave = await users.lastUpdated(USER_ID);

        await users.reopen();
        const shownAfterReload = await users.lastUpdated(USER_ID);
        const diffMinutes = Math.abs(toEpoch(shownAfterReload) - toEpoch(shownAfterSave)) / 60000;
        console.log(`저장 직후='${shownAfterSave}', 재진입 후='${shownAfterReload}', 차이=${diffMinutes.toFixed(1)}분`);

        expect(diffMinutes, `Last Updated 표시가 ${diffMinutes.toFixed(0)}분 차이(시간대 불일치)`).toBeLessThan(1);
    } finally {
        await users.reopen();
        await users.deleteUser(USER_ID);
    }
});

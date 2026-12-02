import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';

/**
 * [결함 재현] Monitoring 화면 탭 그룹 간 DOM id 중복 → 접근성(ARIA) 이름 오류
 * - 상단 탭(Transfer Control / Single Axis Control / Group Parameter)과
 *   하단 탭(Event / Alarm)이 동일한 id(tab-0, tab-1, pane-0, pane-1)를 사용
 * - aria-labelledby="tab-1" 이 첫 번째 tab-1(Single Axis Control)로 해석되어
 *   Alarm 패널의 접근성 이름이 "Single Axis Control" 로 계산됨 (스크린리더/자동화 도구 오인식)
 */
test('CLD_0011 Monitoring 탭/패널 id 가 문서 내에서 유일해야 함', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: '두 el-tabs 가 tab-N/pane-N id 를 중복 사용' });
    const common = new Common(page);
    await common.goto();
    await common.changeLanguage('us');
    await new LoginPage(page).login('tester', 'tester');
    await new MenuPage(page).navigateTo('monitoring');
    await common.popupClose();

    await page.getByRole('tab', { name: 'Alarm', exact: true }).click();

    const duplicatedIds = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[role="tab"], [role="tabpanel"]')].map(e => e.id).filter(Boolean);
        return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    });
    console.log('중복 id:', duplicatedIds);

    // 선택된 Alarm 탭의 패널은 접근성 이름 'Alarm' 으로 조회되어야 함
    await expect.soft(page.getByRole('tabpanel', { name: 'Alarm', exact: true }),
        'Alarm 패널이 접근성 이름 "Alarm" 으로 조회되지 않음(aria-labelledby 가 다른 탭을 가리킴)').toBeVisible({ timeout: 3000 });
    expect(duplicatedIds, '탭/패널 DOM id 가 중복됨').toEqual([]);
});

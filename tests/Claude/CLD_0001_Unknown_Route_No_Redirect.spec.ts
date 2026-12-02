import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';

/**
 * [결함 재현] 존재하지 않는 경로(#/abc) 접근 시 처리 누락
 * - 비로그인: 보호 경로(#/monitoring 등)는 #/login 으로 리디렉트되지만, 미정의 경로는 리디렉트 없이 빈 화면(메뉴 없음)
 * - 로그인: 메뉴만 보이고 본문이 비어 있음(404 안내 / 홈 리디렉트 없음)
 */
const BASE = 'http://192.168.0.223:22001/#';

test('CLD_0001-1 비로그인 상태 미정의 경로 접근 시 로그인 화면으로 리디렉트', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: '미정의 라우트가 인증 가드/폴백 라우트를 거치지 않음' });

    // 대조군: 정의된 보호 경로는 로그인 화면으로 리디렉트됨
    await page.goto(`${BASE}/monitoring`);
    await expect(page).toHaveURL(/#\/login/);

    // 미정의 경로도 동일하게 로그인 화면으로 리디렉트되어야 함
    await page.goto(`${BASE}/abc`);
    await expect(page, '미정의 경로가 로그인 화면으로 리디렉트되지 않고 빈 화면으로 남음').toHaveURL(/#\/login/, { timeout: 5000 });
});

test('CLD_0001-2 로그인 상태 미정의 경로 접근 시 404 안내 또는 홈 리디렉트', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: '미정의 라우트 접근 시 본문이 완전히 비어 있음' });
    const common = new Common(page);
    const loginPage = new LoginPage(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');

    // 이전 화면(Home) 문구가 남아 있는 상태에서 판정하지 않도록, 전환 후 Home 문구가 사라질 때까지 대기
    const welcome = page.getByText('Welcome to Conveyor Control System', { exact: true });
    await expect(welcome).toBeVisible();
    await page.goto(`${BASE}/abc`);
    const redirectedHome = /#\/(\?.*)?$/.test(page.url());
    if (!redirectedHome) {
        await expect(welcome).toBeHidden();
    }
    // 메뉴(사이드바)는 표시되므로 라우터 전환은 완료된 상태
    await expect(page.locator('li[title="home"]')).toBeVisible();

    const mainText = (await page.locator('main').innerText()).trim();
    console.log(`URL=${page.url()}, 본문 길이=${mainText.length}`);
    // 홈으로 리디렉트되거나, 본문에 안내(404 등) 문구가 표시되어야 함
    expect(redirectedHome || mainText.length > 0, '미정의 경로에서 본문이 비어 있고 리디렉트도 되지 않음').toBe(true);
});

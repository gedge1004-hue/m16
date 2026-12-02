import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { Equipment } from '@equipment';

test('MON_0026 Equipment model value change', async ({ page }) => {

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const equipment = new Equipment(page);

    // GUI 진입
    await common.goto();
    // 언어 변경(US)    
    await common.changeLanguage('us');
    // 로그인 진행
    await loginPage.login('tester', 'tester');
    // Monitoring 페이지 진입
    await menuPage.navigateTo('monitoring');
    // 값 변경 → 검증 → (성공/실패 무관) 원래 값 복원
    // 기존: 고정 대기 후 1회 textContent 비교 + 순서 의존 로케이터(.value-box nth) + 실패 시 복원 누락
    await equipment.changeAndRestore('model', 'test_model');
});

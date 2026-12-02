import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';

/**
 * [결함 재현] Monitoring 화면 이탈 시 WebGL 컨텍스트 미해제(누수)
 * - 이탈할 때마다 콘솔 error "⚠️ WebGL Context is lost."
 * - 반복 진입 시 브라우저 경고 "Too many active WebGL contexts. Oldest context will be lost." 발생
 */
test('CLD_0002 Monitoring 반복 진입/이탈 시 WebGL 컨텍스트 누수 없음', async ({ page }) => {
    test.setTimeout(180000);
    test.info().annotations.push({ type: 'defect', description: 'Map canvas 언마운트 시 WebGL context dispose 누락' });

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const consoleIssues: string[] = [];
    page.on('console', msg => {
        if (/WebGL/i.test(msg.text())) consoleIssues.push(`[${msg.type()}] ${msg.text()}`);
    });

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');

    const mapCanvas = page.locator('.canvas-wrapper canvas').first();
    for (let i = 0; i < 20; i++) {
        await menuPage.navigateTo('monitoring');
        await expect(mapCanvas).toBeVisible();
        await menuPage.navigateTo('home');
        await expect(page.getByText('Welcome to Conveyor Control System', { exact: true })).toBeVisible();
    }

    const tooMany = consoleIssues.filter(m => /Too many active WebGL contexts/.test(m));
    const lost = consoleIssues.filter(m => /Context is lost/.test(m));
    console.log(`WebGL 경고 ${tooMany.length}건 / Context lost ${lost.length}건`);
    expect.soft(lost, 'Monitoring 이탈 시 "WebGL Context is lost" 콘솔 에러 발생').toHaveLength(0);
    expect(tooMany, '반복 진입 시 WebGL 컨텍스트가 해제되지 않아 브라우저 한도 초과').toHaveLength(0);
});

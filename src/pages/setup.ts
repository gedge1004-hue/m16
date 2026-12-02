import { Page, Locator, expect } from '@playwright/test';
import { MenuPage } from '@menuPage';

type SetupTab = 'Motion Parameter' | 'Stay Too Long' | 'Custom Setting' | 'Function Test' | 'Service';

/**
 * setup 메뉴
 */
export class Setup {
    private page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    pane(tab: SetupTab): Locator {
        return this.page.getByRole('tabpanel', { name: tab });
    }

    async open(tab: SetupTab) {
        await new MenuPage(this.page).navigateTo('setup');
        await this.page.getByRole('tab', { name: tab, exact: true }).click();
        await expect(this.pane(tab)).toBeVisible();
    }

    /** Stay Too Long 탭의 입력 라벨 목록 */
    async stayTooLongLabels(): Promise<string[]> {
        // 라벨은 <label>이 아닌 입력행 왼쪽의 <p> 요소로 렌더링됨
        const labels = this.pane('Stay Too Long').locator('form p');
        await expect(labels.first()).toBeVisible();
        return (await labels.allInnerTexts()).map(t => t.trim()).filter(Boolean);
    }

    async stayTooLongValues(): Promise<string[]> {
        return this.pane('Stay Too Long').locator('input').evaluateAll(els =>
            els.map(e => (e as HTMLInputElement).value));
    }

    async updateStayTooLong(index: number, value: string) {
        const pane = this.pane('Stay Too Long');
        await pane.locator('input').nth(index).fill(value);
        await pane.getByRole('button', { name: 'Update', exact: true }).click();
    }

    /** Service 탭 - DWS Password Submit */
    async submitDwsPassword(password: string) {
        const pane = this.pane('Service');
        await pane.locator('input[type="password"]').fill(password);
        await pane.getByRole('button', { name: 'Submit', exact: true }).click();
    }
}

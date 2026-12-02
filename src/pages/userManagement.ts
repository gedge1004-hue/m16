import { Page, Locator, expect } from '@playwright/test';
import { MenuPage } from '@menuPage';

/**
 * userInfo 메뉴 (User Management)
 * 컬럼: [체크박스, User ID, Username, Role, Last Updated, Actions]
 */
export class UserManagement {
    private page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    async open() {
        await new MenuPage(this.page).navigateTo('userInfo');
        await expect(this.page.getByText('User Management', { exact: true })).toBeVisible();
    }

    /** 다른 메뉴를 거쳐 재진입하여 서버에서 목록을 다시 받아온다. */
    async reopen() {
        await new MenuPage(this.page).navigateTo('home');
        await this.open();
    }

    row(userId: string): Locator {
        return this.page.locator('main .el-table__body tr')
            .filter({ has: this.page.locator('td').nth(1).getByText(userId, { exact: true }) });
    }

    async exists(userId: string): Promise<boolean> {
        return (await this.row(userId).count()) > 0;
    }

    async addUser(userId: string, password: string, username: string) {
        await this.page.getByRole('button', { name: 'Add User' }).click();
        const dialog = this.page.getByRole('dialog', { name: 'Add User' });
        await expect(dialog).toBeVisible();
        const inputs = dialog.locator('input');
        await inputs.nth(0).fill(userId);
        await inputs.nth(1).fill(password);
        await inputs.nth(2).fill(password);
        await inputs.nth(3).fill(username);
        await dialog.getByRole('button', { name: 'Submit' }).click();
        await expect(dialog).toBeHidden();
        await expect(this.row(userId)).toHaveCount(1);
    }

    async username(userId: string): Promise<string> {
        return (await this.row(userId).locator('td').nth(2).innerText()).trim();
    }

    async lastUpdated(userId: string): Promise<string> {
        return (await this.row(userId).locator('td').nth(4).innerText()).trim();
    }

    /** 인라인 Edit -> Username 변경 -> Save */
    async editUsername(userId: string, username: string) {
        const row = this.row(userId);
        await row.getByRole('button', { name: 'Edit', exact: true }).click();
        const input = row.locator('input[type="text"]').first();
        await expect(input).toBeVisible();
        await input.fill(username);
        await row.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(row.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
    }

    async deleteUser(userId: string) {
        if (!(await this.exists(userId))) return;
        await this.row(userId).getByRole('button', { name: 'Delete', exact: true }).click();
        const confirm = this.page.getByRole('dialog').filter({ hasText: 'Confirm Delete' });
        await confirm.getByRole('button', { name: 'Confirm', exact: true }).click();
        await expect(this.row(userId)).toHaveCount(0);
    }
}

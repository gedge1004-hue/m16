import { Page, Locator, expect } from '@playwright/test';
import { MenuPage } from '@menuPage';
import { WsSpy } from '@wsSpy';

/**
 * History 메뉴 (Task History / Alarm History)
 */
export class History {
    private page: Page;
    private spy?: WsSpy;

    constructor(page: Page, spy?: WsSpy) {
        this.page = page;
        this.spy = spy;
    }

    get taskPane(): Locator {
        return this.page.getByRole('tabpanel', { name: 'Task History' });
    }

    async open() {
        await new MenuPage(this.page).navigateTo('history');
        await this.page.getByRole('tab', { name: 'Task History', exact: true }).click();
        await expect(this.taskPane.locator('.el-pagination__total')).toBeVisible();
        // 진입 시 TaskHistoryReq 가 중복 전송되므로, 늦게 오는 이전 응답이 검색 결과로 오인되지 않게 모두 수신될 때까지 대기
        await this.waitForPendingResponses();
    }

    /**
     * Carrier ID / Zone Name 조건으로 Task History 검색 (검색 아이콘 버튼 클릭)
     * - 서버는 조회 결과가 0건이면 TaskHistoryRsp 를 보내지 않는다(관찰 결과).
     *   따라서 WsSpy 가 있으면 "응답 수신 또는 3초 무응답" 까지 대기한 뒤 Total 안정화를 확인한다.
     */
    async searchTask(filter: { carrierId?: string; zoneName?: string }) {
        await this.taskPane.getByPlaceholder('Please enter carrier ID').fill(filter.carrierId ?? '');
        await this.taskPane.getByPlaceholder('Please enter zone Name').fill(filter.zoneName ?? '');
        const since = Date.now();
        await this.taskPane.locator('button.el-button.is-link').click();
        if (this.spy) {
            const spy = this.spy;
            await expect.poll(() => spy.receivedData('SingalGUIMsgTaskHistoryRsp', since).length > 0
                || Date.now() - since > 3000, { timeout: 10000 }).toBe(true);
        }
        await this.waitForStableTotal();
    }

    private async waitForPendingResponses() {
        if (!this.spy) return;
        const spy = this.spy;
        // 중복 전송된 같은 요청에 서버가 1회만 응답하는 경우가 있어 "요청 수 = 응답 수" 대신
        // "응답 1건 이상 수신 + 1초간 추가 응답 없음" 으로 진입 완료를 판단한다.
        await expect.poll(() => spy.receivedData('SingalGUIMsgTaskHistoryRsp').length, { timeout: 10000 })
            .toBeGreaterThan(0);
        let count = spy.receivedData('SingalGUIMsgTaskHistoryRsp').length;
        let quietSince = Date.now();
        const deadline = Date.now() + 5000;
        while (Date.now() - quietSince < 1000 && Date.now() < deadline) {
            await this.page.waitForTimeout(200);
            const now = spy.receivedData('SingalGUIMsgTaskHistoryRsp').length;
            if (now !== count) {
                count = now;
                quietSince = Date.now();
            }
        }
    }

    async totalCount(): Promise<number> {
        const text = await this.taskPane.locator('.el-pagination__total').innerText();
        const match = text.match(/\d+/);
        if (!match) throw new Error(`Total 텍스트를 해석할 수 없습니다: ${text}`);
        return Number(match[0]);
    }

    private async waitForStableTotal() {
        let previous = '';
        await expect.poll(async () => {
            const current = await this.taskPane.locator('.el-pagination__total').innerText();
            const stable = current === previous;
            previous = current;
            return stable;
        }, { intervals: [500, 700, 1000], timeout: 10000 }).toBe(true);
    }
}

import { Page, Locator, expect } from '@playwright/test';
import { MenuPage } from '@menuPage';

type StatisticTab = 'Task Statistics' | 'Alarm Statistics';

/**
 * Statistic 메뉴 (Task Statistics / Alarm Statistics)
 */
export class Statistic {
    private page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    pane(tab: StatisticTab): Locator {
        return this.page.getByRole('tabpanel', { name: tab });
    }

    async open(tab: StatisticTab) {
        await new MenuPage(this.page).navigateTo('statistic');
        await this.page.getByRole('tab', { name: tab, exact: true }).click();
        await expect(this.pane(tab)).toBeVisible();
    }

    /** 상단 요약 카드 값 (예: 'Total Alarm Codes' -> 6) */
    async summaryValue(tab: StatisticTab, label: string): Promise<number> {
        const card = this.pane(tab).getByText(label, { exact: true }).locator('..');
        await expect(card).toHaveText(new RegExp(`${label}\\s*\\d+`));
        const text = await card.innerText();
        return Number(text.replace(label, '').replace(/[^\d]/g, ''));
    }

    /**
     * Alarm Code Distribution(가로 막대, ECharts canvas) 위를 세로로 훑으며
     * 각 막대의 툴팁 텍스트를 수집한다. canvas 차트라 DOM에서 직접 읽을 수 없기 때문.
     */
    async alarmCodeTooltips(): Promise<string[]> {
        const chart = this.pane('Alarm Statistics')
            .locator('div', { hasText: /^Alarm Code Distribution$/ }).locator('..')
            .locator('canvas').first();
        await expect(chart).toBeVisible();
        const box = await chart.boundingBox();
        if (!box) throw new Error('Alarm Code Distribution 차트를 찾을 수 없습니다.');

        const tips = new Set<string>();
        const x = box.x + box.width * 0.25;
        for (let y = box.y + 10; y < box.y + box.height - 10; y += 8) {
            await this.page.mouse.move(x, y);
            await this.page.waitForTimeout(120);
            const texts = await this.page.locator('div').evaluateAll(els => els
                .filter(e => e.style.pointerEvents === 'none'
                    && getComputedStyle(e).position === 'absolute'
                    && getComputedStyle(e).display !== 'none'
                    && getComputedStyle(e).opacity !== '0'
                    && /Alarm Count/.test(e.innerText))
                .map(e => e.innerText.replace(/\s+/g, ' ').trim()));
            texts.forEach(t => tips.add(t));
        }
        return [...tips];
    }
}

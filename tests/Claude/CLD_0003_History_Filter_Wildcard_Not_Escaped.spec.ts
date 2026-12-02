import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { History } from '@history';
import { WsSpy } from '@wsSpy';

/**
 * [결함 재현] Task History 검색어의 '%', '_' 가 SQL LIKE 와일드카드로 해석됨(이스케이프 누락)
 * - Carrier ID '%'  -> Carrier가 있는 거의 모든 이력(147,856건) 조회
 * - Zone Name '6ACNVB01_MI14_' -> MI141 + MI142 합계(80,264건) 조회
 */
test.describe('CLD_0003 History 검색 특수문자 처리', () => {
    let history: History;

    test.beforeEach(async ({ page }) => {
        const spy = new WsSpy(page);
        await spy.attach();
        const common = new Common(page);
        await common.goto();
        await common.changeLanguage('us');
        await new LoginPage(page).login('tester', 'tester');
        history = new History(page, spy);
        await history.open();
    });

    test('CLD_0003-1 Carrier ID "%" 는 문자 그대로 검색되어야 함', async () => {
        test.info().annotations.push({ type: 'defect', description: "'%' 가 와일드카드로 동작하여 전체 조회" });
        await history.searchTask({ carrierId: 'NOT_EXIST_ID' });
        expect(await history.totalCount(), '대조군: 존재하지 않는 Carrier ID 는 0건').toBe(0);

        await history.searchTask({ carrierId: '%' });
        expect(await history.totalCount(), "'%' 검색 결과가 0건이 아님(와일드카드 해석)").toBe(0);
    });

    test('CLD_0003-2 Zone Name "_" 는 임의 1문자로 해석되면 안 됨', async () => {
        test.info().annotations.push({ type: 'defect', description: "'_' 가 단일문자 와일드카드로 동작" });
        await history.searchTask({ zoneName: '6ACNVB01_MI141' });
        const exact = await history.totalCount();
        expect(exact, '대조군: 실제 Zone 이름 검색은 결과가 존재').toBeGreaterThan(0);

        // 'MI14_' 라는 Zone 은 존재하지 않으므로 0건이어야 함
        await history.searchTask({ zoneName: '6ACNVB01_MI14_' });
        expect(await history.totalCount(), "'_' 가 와일드카드로 해석되어 MI141/MI142 가 함께 조회됨").toBe(0);
    });
});

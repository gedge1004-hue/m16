import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { Statistic } from '@statistic';
import { WsSpy } from '@wsSpy';

/**
 * [결함 재현] Alarm Statistics - 서버가 보내지 않은 0건 알람코드가 차트에 추가 표시됨
 * - 서버 응답(SingalGUIMsgAlarmStatisticRsp, RequestedType=1)의 코드 6개, 'Total Alarm Codes' 카드 6
 * - 그러나 Alarm Code Distribution 차트에는 7개 막대(11010 "Alarm Count: 0") 표시
 * - 동일 항목 툴팁에 오타: "Invalid mater configuration" (master)
 */
test.describe('CLD_0004 Alarm Code Distribution 정합성', () => {
    let statistic: Statistic;
    let serverCodes: Record<string, string>;
    let tooltips: string[];

    test.beforeEach(async ({ page }) => {
        test.setTimeout(120000);
        const spy = new WsSpy(page);
        await spy.attach();
        const common = new Common(page);
        await common.goto();
        await common.changeLanguage('us');
        await new LoginPage(page).login('tester', 'tester');

        statistic = new Statistic(page);
        const since = Date.now();
        await statistic.open('Alarm Statistics');
        await expect.poll(() => spy.receivedData('SingalGUIMsgAlarmStatisticRsp', since)
            .filter(d => d.RequestedType === '1').length).toBeGreaterThan(0);
        serverCodes = spy.receivedData('SingalGUIMsgAlarmStatisticRsp', since)
            .filter(d => d.RequestedType === '1').pop().AlarmCount;
        tooltips = await statistic.alarmCodeTooltips();
        console.log('서버 알람코드:', serverCodes);
        console.log('차트 툴팁:', tooltips);
    });

    test('CLD_0004-1 차트 항목 수 = Total Alarm Codes = 서버 응답 코드 수', async () => {
        test.info().annotations.push({ type: 'defect', description: '0건 코드(11010)가 차트에만 추가 표시' });
        const totalCodes = await statistic.summaryValue('Alarm Statistics', 'Total Alarm Codes');
        expect(totalCodes, '대조군: 카드 값 = 서버 코드 수').toBe(Object.keys(serverCodes).length);
        expect(tooltips.length, '차트 막대 수 확인을 위한 툴팁 수집 실패').toBeGreaterThan(0);

        expect.soft(tooltips.filter(t => /Alarm Count:\s*0$/.test(t)), '0건 알람코드가 차트에 표시됨').toEqual([]);
        expect(tooltips.length, '차트 항목 수가 Total Alarm Codes 와 불일치').toBe(totalCodes);
    });

    test('CLD_0004-2 알람코드 설명 오타 없음 (mater -> master)', async () => {
        test.info().annotations.push({ type: 'defect', description: '11010 설명 "Invalid mater configuration" 오타' });
        expect(tooltips.length).toBeGreaterThan(0);
        expect(tooltips.filter(t => /\bmater\b/i.test(t)), '"mater" 오타가 포함된 알람 설명 존재').toEqual([]);
    });
});

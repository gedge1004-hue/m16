import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { Statistic } from '@statistic';
import { WsSpy } from '@wsSpy';

/**
 * [결함 의심 재현] Statistic 요약 카드 수치 정합성
 * 1) Task Statistics: OUTPUT Unload + Other Unload (148,719) > Total Tasks (148,648)
 *    - INPUT Load + Other Load 는 Total Tasks 와 정확히 일치 → 언로드 집계만 총계를 초과
 * 2) Alarm Statistics: 'Alarmed Zones'(359) 가 알람 발생 Zone '수'가 아니라 Zone 알람 '건수 합'(833-474)으로 표시됨
 *    - 서버 응답 기준 알람 발생 Zone 은 수십 개 수준
 * ※ 사양 확인 필요 항목(라벨 의미)이므로 리포트에 '의심'으로 분류
 */
test.describe('CLD_0005 Statistic 요약 수치 정합성', () => {
    test.beforeEach(async ({ page }) => {
        const common = new Common(page);
        await common.goto();
        await common.changeLanguage('us');
        await new LoginPage(page).login('tester', 'tester');
    });

    test('CLD_0005-1 Unload 집계 합계가 Total Tasks 를 초과하지 않음', async ({ page }) => {
        test.info().annotations.push({ type: 'suspect', description: 'Unload 합계 > Total Tasks' });
        const statistic = new Statistic(page);
        await statistic.open('Task Statistics');
        const total = await statistic.summaryValue('Task Statistics', 'Total Tasks');
        const load = await statistic.summaryValue('Task Statistics', 'INPUT Load FOUP')
            + await statistic.summaryValue('Task Statistics', 'Other Load FOUP');
        const unload = await statistic.summaryValue('Task Statistics', 'OUTPUT Unload FOUP')
            + await statistic.summaryValue('Task Statistics', 'Other Unload FOUP');
        console.log(`Total=${total}, Load합=${load}, Unload합=${unload}`);

        expect(load, '대조군: Load 합계 = Total Tasks').toBe(total);
        expect(unload, `Unload 합계(${unload})가 Total Tasks(${total})를 초과`).toBeLessThanOrEqual(total);
    });

    test('CLD_0005-2 Alarmed Zones 는 알람 발생 Zone 수와 일치', async ({ page }) => {
        test.info().annotations.push({ type: 'suspect', description: 'Alarmed Zones 가 Zone 수가 아닌 알람 건수로 표시' });
        // 이미 연결된 WebSocket 은 가로챌 수 없으므로 Spy 부착 후 새로고침하여 재연결
        const spy = new WsSpy(page);
        await spy.attach();
        await page.reload();
        if (page.url().includes('login')) {
            await new LoginPage(page).login('tester', 'tester');
        }
        const statistic = new Statistic(page);
        const since = Date.now();
        await statistic.open('Alarm Statistics');
        await expect.poll(() => spy.receivedData('SingalGUIMsgAlarmStatisticRsp', since)
            .filter(d => d.RequestedType === '0').length).toBeGreaterThan(0);
        const byZone = spy.receivedData('SingalGUIMsgAlarmStatisticRsp', since)
            .filter(d => d.RequestedType === '0').pop().AlarmCount as Record<string, string>;
        const zoneKeys = Object.keys(byZone).filter(k => k !== '-1');
        const zoneAlarmSum = zoneKeys.reduce((s, k) => s + Number(byZone[k]), 0);
        const alarmedZones = await statistic.summaryValue('Alarm Statistics', 'Alarmed Zones');
        console.log(`Alarmed Zones 카드=${alarmedZones}, 서버 Zone 수=${zoneKeys.length}, Zone 알람 합=${zoneAlarmSum}`);

        expect(alarmedZones, 'Alarmed Zones 카드가 Zone 수가 아닌 Zone 알람 건수 합계를 표시').toBe(zoneKeys.length);
    });
});

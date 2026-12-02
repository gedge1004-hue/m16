import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { Setup } from '@setup';

/**
 * [결함 재현] Setup > Stay Too Long 탭 라벨이 번역되지 않은 내부 키 그대로 노출
 * - "StayingTransferCarrierTimeoutField", "StayingInputCarrierTimeoutField", "StayingOutputCarrierTimeoutField"
 */
test('CLD_0008 Stay Too Long 라벨이 사용자용 문구로 표시', async ({ page }) => {
    test.info().annotations.push({ type: 'defect', description: 'i18n 키(…Field) 가 라벨로 그대로 노출' });
    const common = new Common(page);
    await common.goto();
    await common.changeLanguage('us');
    await new LoginPage(page).login('tester', 'tester');

    const setup = new Setup(page);
    await setup.open('Stay Too Long');
    const labels = await setup.stayTooLongLabels();
    console.log('Stay Too Long 라벨:', labels);

    expect(labels.length).toBe(3);
    const rawKeys = labels.filter(l => /^[A-Z][A-Za-z]+Field$/.test(l));
    expect(rawKeys, '번역되지 않은 내부 키가 라벨로 표시됨').toEqual([]);
});

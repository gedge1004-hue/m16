import { test, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { TransferControl } from '@transferControl';

test('MON_0173 Warning Popup - Close Other Alarm', async ({ page }, testInfo) => {
    test.setTimeout(300000);

    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    const transferControl = new TransferControl(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');
    await common.popupClose();
    await common.alarmAllClear();
    await common.deleteAllTasks();

    try {
        const targetZoneIds = ['2012011', '2012012', '2012013'];
        const mapCanvas = page.locator('.canvas-wrapper canvas');
        const searchZoneInput = page.locator('.el-input__inner').first();

        // 1. 맵 위치/줌에 영향받지 않도록 Search Zone으로 검색 후 중앙에 캐리어 설치
        for (let index = 0; index < targetZoneIds.length; index++) {
            const zoneId = targetZoneIds.slice(index, index + 1).shift()!;
            await searchZoneInput.fill(zoneId);
            await page.locator('.el-button.is-circle').click();
            await page.waitForTimeout(1000);

            const mapBox = await mapCanvas.boundingBox();
            if (!mapBox) throw new Error('Map canvas is not available');

            const centerX = Math.round(mapBox.x + mapBox.width / 2);
            const centerY = Math.round(mapBox.y + mapBox.height / 2);

            await mapView.installCarrier(centerX, centerY, index === 0);
            await common.popupClose();
        }

        const taskRows = page.getByRole('table').last().locator('.el-table-v2__row.task-info-table__row');
        await expect(taskRows).toHaveCount(targetZoneIds.length);
        const sourceZones = await taskRows.evaluateAll(rows =>
            rows.map(row => row.querySelectorAll('.el-table-v2__cell-text').item(3)?.textContent?.trim()),
        );

        await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
        const singleAxisTab = page.getByRole('tabpanel', { name: 'Single Axis Control' });
        await singleAxisTab.locator('.el-select').click();
        const zoneOptions = await page.getByRole('option').allTextContents();
        await page.keyboard.press('Escape');

        const installedZoneIds = new Set(sourceZones);
        const junctionZoneIds = [...new Set(zoneOptions
            .map(option => {
                const match = option.match(/Zone_(\d+)\b/);
                return match ? match.slice(1).shift() : undefined;
            })
            .filter((zoneId): zoneId is string => Boolean(zoneId)))]
            .filter(zoneId => !installedZoneIds.has(zoneId));

        const warningHeader = page.locator('header.el-dialog__header', { hasText: 'Warning' });
        const warningDialog = page.locator('.el-dialog').filter({ has: warningHeader });
        const transferPanel = page.getByRole('tabpanel', { name: 'Transfer Control' });

        // 2. 복수의 Warning 알람 발생시키기
        for (let index = 0; index < targetZoneIds.length; index++) {
            const junctionId = junctionZoneIds.slice(index, index + 1).shift()!;
            await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();
            await taskRows.nth(index).click();

            await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
            await searchZoneInput.fill(junctionId);
            await page.locator('.el-button.is-circle').click();
            await page.waitForTimeout(1500);

            const mapBox = await mapCanvas.boundingBox();
            if (!mapBox) throw new Error('Map canvas is not available');

            await mapView.addJunction(
                Math.round(mapBox.x + mapBox.width / 2),
                Math.round(mapBox.y + mapBox.height / 2),
                false,
            );

            const mapContextMenu = page.locator('.popover-box');
            if (await mapContextMenu.isVisible()) {
                await page.mouse.click(Math.round(mapBox.x + 20), Math.round(mapBox.y + 20));
            }
            await expect(mapContextMenu).toBeHidden();

            await page.getByRole('tab', { name: 'Transfer Control', exact: true }).click();
            await transferControl.reverseChangeDestination('Y');
            await expect(warningDialog).toBeVisible({ timeout: 10000 });

            if (index === 0) {
                const dialogBox = await warningDialog.boundingBox();
                const headerBox = await warningHeader.boundingBox();
                const panelBox = await transferPanel.boundingBox();
                if (dialogBox && headerBox && panelBox && mapBox) {
                    const targetX = panelBox.x + panelBox.width - dialogBox.width - 20;
                    const targetY = panelBox.y + panelBox.height - dialogBox.height - 20;
                    const startX = headerBox.x + headerBox.width / 2;
                    const startY = headerBox.y + headerBox.height / 2;
                    await page.mouse.move(startX, startY);
                    await page.mouse.down();
                    await page.mouse.move(startX + targetX - dialogBox.x, startY + targetY - dialogBox.y, { steps: 20 });
                    await page.mouse.up();
                }
            }
        }

        // 3. Warning 팝업 내부 검증 (오류 상세 열기 -> 다른 오류 [X] 삭제 -> 삭제 확인 및 나머지 유지 확인)
        const warningRows = warningDialog.locator('.el-dialog__body li');
        await expect.poll(() => warningRows.count(), { timeout: 10000 }).toBeGreaterThanOrEqual(targetZoneIds.length);

        const initialCount = await warningRows.count();
        const allWarningTexts = (await warningRows.allInnerTexts()).map(text => text.trim());

        const selectedWarning = warningRows.first();
        const otherWarning = warningRows.nth(1);
        const [, otherText] = allWarningTexts;

        // 세부 내용 열기 및 너비 확장 애니메이션 완료 대기
        await selectedWarning.click();
        await expect(warningDialog).toContainText(/AlarmCode/i);
        await page.waitForTimeout(400);

        // 다른 오류의 [X] 버튼 클릭
        const closeIcon = otherWarning.locator('.el-icon').last();
        await expect(closeIcon).toBeVisible();
        await closeIcon.click();

        // 검증 1: 전체 행 개수가 1개 줄었는지 확인
        await expect(warningRows).toHaveCount(initialCount - 1);

        // 검증 2: 삭제한 오류(otherText)가 목록에서 사라졌는지 확인
        await expect(warningRows.filter({ hasText: otherText })).toHaveCount(0);

        // 검증 3: 삭제되지 않은 나머지 오류 텍스트들이 그대로 유지되는지 확인
        const remainingTexts = allWarningTexts.filter((_, idx) => idx !== 1);
        const currentTexts = (await warningRows.allInnerTexts()).map(text => text.trim());
        expect(currentTexts).toEqual(remainingTexts);

        // 검증 4: 세부 내용 패널이 닫혔는지 확인
        await expect(warningDialog).not.toContainText(/AlarmCode/i);
    } catch (error) {
        const screenshotPath = testInfo.outputPath('MON_0173_failed.png');
        await page.screenshot({ path: screenshotPath });
        await testInfo.attach('MON_0173_failed.png', { path: screenshotPath, contentType: 'image/png' });
        throw error;
    } finally {
        await common.popupClose();
        await common.deleteAllTasks();
        await common.alarmAllClear();
    }
});

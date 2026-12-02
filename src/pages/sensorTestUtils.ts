import { Page, expect } from '@playwright/test';
import { Common } from '@common';
import { LoginPage } from '@login';
import { MenuPage } from '@menuPage';
import { MapView } from '@mapView';
import { SingleAxisControl } from '@singleAxisControl';

export type SensorNumber = 1 | 2 | 3;
export type SensorStatus = 'ON' | 'OFF';

const carrierZones: Record<SensorNumber, string> = {
    1: '2012011',
    2: '2012012',
    3: '2012013',
};

export async function setupSensorTest(page: Page) {
    const common = new Common(page);
    const loginPage = new LoginPage(page);
    const menuPage = new MenuPage(page);
    const mapView = new MapView(page);
    const singleAxisControl = new SingleAxisControl(page);

    await common.goto();
    await common.changeLanguage('us');
    await loginPage.login('tester', 'tester');
    await menuPage.navigateTo('monitoring');
    await common.deleteAllTasks();
    await page.getByRole('tab', { name: 'Single Axis Control', exact: true }).click();
    await singleAxisControl.selectZone('Zone_2012002 LD');

    return { common, mapView, singleAxisControl };
}

export function sensorRow(page: Page, sensor: SensorNumber) {
    return page.getByRole('tabpanel', { name: 'Single Axis Control' })
        .getByText(`Sensor ${sensor}`, { exact: true }).locator('..');
}

export async function expectSensorStatus(
    page: Page,
    sensor: SensorNumber,
    status: SensorStatus,
    timeout?: number,
) {
    await expect(sensorRow(page, sensor)).toHaveText(new RegExp(`Sensor ${sensor}${status}`), { timeout });
}

export async function installCarrierForSensor(
    mapView: MapView,
    sensor: SensorNumber,
    ensureMiniMapClosed = true,
) {
    await mapView.installCarrierInZone(carrierZones[sensor], ensureMiniMapClosed);
}

/**
 * Task List 첫 번째 Task 를 Pause -> Abort 하고 목록에서 제거될 때까지 대기
 * - 기존: 전역 row 개수(countBefore - 1)로 판정 → Transfer Control/Task List/고정열 테이블에
 *   같은 Task 가 중복 렌더링되어 개수가 2~3씩 줄어 실패. Task ID 기준으로 판정하도록 수정.
 */
export async function abortCarrier(page: Page) {
    const common = new Common(page);
    const firstRow = common.taskListRows().first();
    await expect(firstRow).toBeVisible();
    const taskId = (await firstRow.locator('.el-table-v2__cell-text').first().innerText()).trim();
    const taskRow = common.taskListRow(taskId);
    const taskState = taskRow.locator('.el-table-v2__cell-text').nth(6);
    const commandPicker = page.locator('.el-dialog').filter({ hasText: /Task \d+ Command Picker/ });

    if ((await taskState.innerText()).trim() !== 'COMPLETE') {
        await taskRow.dblclick();
        await commandPicker.getByRole('button', { name: 'Pause', exact: true }).click();
        await expect(taskState).toHaveText(/PAUSED|COMPLETE/);

        // Pause 직후 Abort 가 간헐적으로 무시되므로, 제거되지 않으면 Abort 재전송 (최대 3회)
        for (let retry = 0; retry < 3; retry++) {
            if ((await taskState.innerText().catch(() => 'COMPLETE')).trim() !== 'PAUSED') break;
            await taskRow.dblclick();
            await commandPicker.getByRole('button', { name: 'Abort', exact: true }).click();
            if (await expect(taskRow).toHaveCount(0, { timeout: 20000 }).then(() => true, () => false)) break;
        }
    }
    await expect(taskRow, `Task ${taskId} 가 Task List 에서 제거되어야 함`).toHaveCount(0, { timeout: 40000 });
}

/** Task List 의 모든 Task 정리 (상태 기반 Pause/Abort, Task ID 기준 제거 확인) */
export async function abortAllCarriers(page: Page) {
    await new Common(page).deleteAllTasks();
}

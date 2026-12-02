import { expect, Locator, Page } from "@playwright/test";

export class Common {

    private page: Page;
    
    constructor(page: Page) {
        this.page = page;
    }

    /**
     * 로그인 페이지 이동 
     */
    async goto() {
        await this.page.goto('http://192.168.0.223:22001/#/');
        await this.page.waitForLoadState();
    }

    /**
     * 언어 변경 
     */
    async changeLanguage(lang: 'kr' | 'us' | 'cn' | 'jp') {
        // 지구본 클릭
        await this.page.locator('span.language-trigger').click();

        // 입력받은 축약어를 화면에 보이는 실제 라벨 텍스트와 맵핑
        const labelMap = {
            kr: '한국어',
            us: 'English',
            cn: '简体中文',
            jp: '日本語'
        };

        const targetLabel = labelMap[lang];

        // 언어 클릭
        await this.page.locator('.el-dropdown-menu__item').filter({ has: this.page.locator('.language-label', { hasText: targetLabel }) }).click();
    }

    /**
     * 하단 Task List 테이블
     * - 상단 Transfer Control 테이블과 헤더/row 클래스가 동일하고,
     *   행이 있을 때는 고정열("No") 전용 테이블이 추가 렌더링되므로 getByRole('table').last() 는 데이터에 따라 대상이 바뀐다.
     * - 'Task ID' 헤더를 가진 메인 테이블 중 마지막 것이 Task List.
     */
    taskListTable(): Locator {
        return this.page.getByRole('table')
            .filter({ has: this.page.getByRole('columnheader', { name: 'Task ID', exact: true }) })
            .last();
    }

    taskListRows(): Locator {
        return this.taskListTable().locator('.el-table-v2__row.task-info-table__row');
    }

    /** Task List 의 특정 Task 행 (Task ID 셀 일치) */
    taskListRow(taskId: string): Locator {
        return this.taskListRows().filter({
            has: this.page.locator(`.el-table-v2__cell-text[title="${taskId}"]`),
        });
    }

    /**
     * Task List 의 모든 Task 를 상태에 맞게 Pause/Abort 하여 제거한다.
     * - TRANSFERRING 은 Pause 후 Abort, 그 외 상태는 바로 Abort
     * - Abort 후 COMPLETE 상태로 10초 이상 남아 있다가 사라지므로 Task ID 기준으로 제거를 확인
     * - 모든 대기에 timeout 을 두어, finally 정리 단계가 테스트 timeout 까지 멈추지 않도록 한다.
     */
    async deleteAllTasks() {
        await this.popupClose();
        await this.page.keyboard.press('Escape');

        const rows = this.taskListRows();
        const commandPicker = this.page.locator('.el-dialog').filter({ hasText: /Task \d+ Command Picker/ });

        // Task 목록은 WebSocket 으로 늦게 도착할 수 있으므로 잠시 대기 (없으면 그대로 진행)
        await rows.first().waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});

        // Pause 직후 보낸 Abort 가 간헐적으로 무시되는 현상이 있어, 제거되지 않으면 다음 반복에서 Abort 를 재전송한다.
        for (let attempt = 0; attempt < 8 && await rows.count() > 0; attempt++) {
            const cells = rows.first().locator('.el-table-v2__cell-text');
            const taskId = (await cells.nth(0).innerText()).trim();
            const state = (await cells.nth(6).innerText()).trim();
            const taskRow = this.taskListRow(taskId);
            const taskState = taskRow.locator('.el-table-v2__cell-text').nth(6);
            console.log(`🧹 Task ${taskId} (${state}) 정리`);

            if (state !== 'COMPLETE') {
                if (state === 'TRANSFERRING') {
                    await this.openCommandPicker(taskRow, commandPicker);
                    await commandPicker.getByRole('button', { name: 'Pause', exact: true }).click();
                    await expect(commandPicker).toBeHidden();
                    await expect(taskState).toHaveText(/PAUSED|COMPLETE/, { timeout: 30000 });
                }
                if ((await taskState.innerText().catch(() => 'COMPLETE')).trim() !== 'COMPLETE') {
                    await this.openCommandPicker(taskRow, commandPicker);
                    await commandPicker.getByRole('button', { name: 'Abort', exact: true }).click();
                    await expect(commandPicker).toBeHidden();
                }
            }
            const removed = await expect(taskRow).toHaveCount(0, { timeout: 25000 }).then(() => true, () => false);
            if (!removed) {
                console.warn(`⚠️ Task ${taskId} 가 Abort 후 25초 내 제거되지 않아 재시도합니다.`);
            }
        }
        await expect(rows, 'Task List 정리 후 남은 Task 가 없어야 함').toHaveCount(0);
    }

    private async openCommandPicker(taskRow: Locator, commandPicker: Locator) {
        await expect(async () => {
            if (!(await commandPicker.isVisible())) {
                await taskRow.dblclick({ timeout: 3000 });
            }
            await expect(commandPicker).toBeVisible({ timeout: 2000 });
        }).toPass({ timeout: 15000 });
    }

    async expectEventLog(expected: RegExp) {
        await this.page.getByRole('tab', { name: 'Event', exact: true }).click();
        const eventLog = this.page.locator('.monaco-editor');
        await expect.poll(
            async () => (await eventLog.innerText()).replace(/\u00a0/g, ' '),
            { timeout: 10000 },
        ).toMatch(expected);
    }

    async deleteTaskListRows(taskRows: Locator) {
        const commandPicker = this.page.locator('.el-dialog').filter({ hasText: /Task \d+ Command Picker/ });

        while (await taskRows.count() > 0) {
            const firstRow = taskRows.first();
            const taskId = (await firstRow.locator('.el-table-v2__cell-text').nth(0).innerText()).trim();
            const taskRow = taskRows.filter({ hasText: taskId });
            const taskState = taskRow.locator('.el-table-v2__cell-text').nth(6);
            const state = (await taskState.innerText()).trim();
            const waitForRemoval = async () => {
                try {
                    await expect(taskRow, `Task ${taskId} should leave the Task List`)
                        .toHaveCount(0, { timeout: 15000 });
                    return true;
                } catch {
                    if (await taskRow.count() === 0) {
                        return true;
                    }
                    console.warn(`Task ${taskId} remains in the Task List after cleanup.`);
                    return false;
                }
            };

            if (state === 'COMPLETE') {
                if (!(await waitForRemoval())) {
                    return;
                }
                continue;
            }

            await taskRow.dblclick();
            await expect(commandPicker).toBeVisible();

            if (state === 'TRANSFERRING') {
                await commandPicker.getByRole('button', { name: 'Pause', exact: true }).click();
                await expect(taskState).toHaveText('PAUSED', { timeout: 30000 });
                await expect(commandPicker).toBeHidden();
                await taskRow.dblclick();
                await expect(commandPicker).toBeVisible();
            }

            await commandPicker.getByRole('button', { name: 'Abort', exact: true }).click();
            await expect(commandPicker).toBeHidden();
            if (!(await waitForRemoval())) {
                return;
            }
        }
    }

    async initializeMouseTracker() {
        await this.page.addInitScript(() => {
            // 실행할 마우스 트래커 주입 핵심 로직을 함수로 분리
            const injectTracker = () => {
                if (document.getElementById('playwright-mouse-pointer')) return;
                
                const box = document.createElement('div');
                box.id = 'playwright-mouse-pointer';
                box.style.position = 'fixed';
                box.style.top = '0';
                box.style.left = '0';
                box.style.width = '14px';
                box.style.height = '14px';
                box.style.background = 'rgba(255, 0, 0, 0.8)';
                box.style.border = '2px solid white';
                box.style.borderRadius = '50%';
                box.style.pointerEvents = 'none';
                box.style.zIndex = '999999';
                box.style.transition = 'all 0.08s ease-out';
                document.body.appendChild(box);

                window.addEventListener('mousemove', (e) => {
                    box.style.left = `${e.clientX - 7}px`;
                    box.style.top = `${e.clientY - 7}px`;
                });
            };

            // 이미 DOM이 다 로드되어 완료(complete/interactive) 상태라면 즉시 실행, 아니라면 이벤트 대기
            if (document.readyState === 'loading') {
                window.addEventListener('DOMContentLoaded', injectTracker);
            } else {
                injectTracker();
            }
        });
    }

    async popupClose() {
        const warningHeader = this.page.locator('header.el-dialog__header', { hasText: 'Warning' });
        const closeButton = warningHeader.locator('button');

        // 만약 호출하는 시점에 이미 팝업이 떠 있다면 0초 만에 바로 통과
        try {
            await warningHeader.waitFor({ state: 'visible', timeout: 1000 });
        } catch (e) {
            // 1초 동안 기다렸는데도 안 뜨면, 팝업이 없는 것으로 간주하고 함수를 종료 (Fail 안 됨)
            return;
        }
        // 팝업이 확인되었으므로 버튼을 클릭해 닫음
        try {
            await closeButton.click({ timeout: 2000 });
        } catch (error) {
            if (await warningHeader.isVisible()) {
                throw error;
            }
        }
        // 버튼 누른 후 팝업이 완전히 사라질 때까지 대기
        await expect(warningHeader).toBeHidden();
    }

    async alarmAllClear() {
        // Alarm 탭 선택
        await this.page.getByRole('tab', { name: 'Alarm', exact: true }).click();

        // Alarm 탭 패널 로케이터
        // - GUI 결함: 두 탭 그룹이 같은 id(tab-1/pane-1)를 중복 사용 → Alarm 패널의 접근성 이름이 'Single Axis Control' 로 계산됨
        //   따라서 getByRole('tabpanel', { name: 'Alarm' }) 도, '#pane-1' 도 신뢰할 수 없음
        // - 'Alarm' 탭을 가진 탭 그룹 안에서 현재 보이는 패널을 사용
        const alarmTabs = this.page.locator('.el-tabs').filter({ has: this.page.getByRole('tab', { name: 'Alarm', exact: true }) });
        const alarmPane = alarmTabs.locator('[role="tabpanel"]:not([aria-hidden="true"])');
        const alarmRows = alarmPane.locator('.el-table__body tbody tr.el-table__row');
        const allClearBtn = alarmPane.getByRole('button', { name: 'All Clear' });

        // 테이블(행 또는 빈 상태 문구)이 렌더링될 때까지 대기한 뒤 판단
        await expect(alarmPane.locator('.el-table__body tbody tr.el-table__row, .el-table__empty-text').first())
            .toBeVisible({ timeout: 5000 }).catch(() => {});

        // Alarm 데이터 행이 1개 이상 존재하면 All Clear 버튼 클릭
        if ((await alarmRows.count()) > 0) {
            await allClearBtn.click();

            // (선택 사항) 클릭 후 모든 행이 사라졌는지 검증
            await expect(alarmRows).toHaveCount(0);
        }
    }

}
import { test, expect, Locator, Page } from "@playwright/test";
import { MenuPage } from '@menuPage';

export class Equipment {

    private page: Page;
    
    constructor(page: Page) {
        this.page = page;
    }

    /**
     * Communication state
     */
    async commState(stateValue: string, option: string) {
        
        const commState = this.page.locator('.state-row').first();
        
        // 기본 값으로 시작
        await commState.click();
        await this.page.locator('.el-check-tag', { hasText: 'Enable' }).click();
        await this.page.getByRole('button', { name: 'OK', exact: true }).click();

        // Communication State 클릭하여 command 팝업 띄우기       
        await commState.click();
        
        // Communication State command 팝업 확인
        await expect(this.page.getByRole('heading', { name: 'Communication State Command', exact: true })).toBeVisible({ timeout: 5000 });
        
        if (stateValue == "enable") {
            // Enable 클릭
            await this.page.locator('.el-check-tag', { hasText: 'Enable' }).click();
        } else if (stateValue == "disable") {
            // Disable 클릭
            await this.page.locator('.el-check-tag', { hasText: 'Disable' }).click();
        } else if (stateValue == "none") {
            // 아무것도 클릭하지 않고 팝업 유지 상태
        } else {
            // ❌ 실패 처리 후 즉시 함수를 종료하도록 return 추가
            throw new Error(`유효하지 않은 stateValue가 입력되었습니다: '${stateValue}'. ('enable' 또는 'disable' 또는 'none' 만 가능)`);
        }
        
        if (option == "ok") {
            // command 팝업 OK 클릭
            await this.page.getByRole('button', { name: 'OK', exact: true }).click();
        } else if (option == "cancel") {
            // command 팝업 Cancel 클릭
            await this.page.getByRole('button', { name: 'Cancel', exact: true }).click();
        } else if (option == "none") {
            // 아무것도 클릭하지 않고 팝업 유지
        } else {
            // ❌ 실패 처리 후 즉시 함수를 종료하도록 return 추가
            throw new Error(`유효하지 않은 option이 입력되었습니다: '${option}'. ('ok', 'cancel', 'none' 만 가능)`);
        }
    }

    /**
     * Control state
     */
    async conState(stateValue: string, option: string) {
        // 기본 값으로 시작
        const commState = this.page.locator('.state-row').nth(1);
        await commState.click();
        await this.page.locator('.el-check-tag', { hasText: 'ONLINE-LOCAL' }).click();
        await this.page.getByRole('button', { name: 'OK', exact: true }).click();

        // Control State 클릭하여 command 팝업 띄우기
        await commState.click();

        // Control State command 팝업 확인
        await expect(this.page.getByRole('heading', { name: 'Control State Command', exact: true })).toBeVisible({ timeout: 5000 });

        if (stateValue == "none") {
            // 아무것도 클릭하지 않고 팝업 유지
        } else if (stateValue == "offline") {
            // OFFLINE 클릭
            await this.page.locator('.el-check-tag', { hasText: 'OFFLINE' }).click();
        } else if (stateValue == "onLocal") {
            // ONLINE-LOCAL 클릭
            await this.page.locator('.el-check-tag', { hasText: 'ONLINE-LOCAL' }).click();
        } else if (stateValue == "onRemote") {
            // Online-Remote 클릭
            await this.page.locator('.el-check-tag', { hasText: 'Online-Remote' }).click();
        } else {
            // ❌ 실패 처리 후 즉시 함수를 종료하도록 return 추가
            throw new Error(`유효하지 않은 stateValue가 입력되었습니다: '${stateValue}'. ('none' 또는 'offline' 또는 'onLocal' 또는 'onRemote' 만 가능)`);
        }

        if (option == "ok") {
            // command 팝업 OK 클릭
            await this.page.getByRole('button', { name: 'OK', exact: true }).click();
        } else if (option == "cancel") {
            // command 팝업 Cancel 클릭
            await this.page.waitForTimeout(2500);
            await this.page.getByRole('button', { name: 'Cancel', exact: true }).click();
        } else if (option == "none") {
            // 아무것도 클릭하지 않고 팝업 유지
        } else {
            // ❌ 실패 처리 후 즉시 함수를 종료하도록 return 추가
            throw new Error(`유효하지 않은 option이 입력되었습니다: '${option}'. ('ok', 'cancel', 'none' 만 가능)`);
        }
    }

    /**
     * Equipment 값 표시 박스 (라벨 기준 — .value-box nth(1)/nth(2) 같은 순서 의존 로케이터 대체)
     */
    valueBox(equipParam: 'model' | 'name' | 'timeout'): Locator {
        const labelMap = { model: 'Equipment Model', name: 'Equipment Name', timeout: 'Transfer Timeout' };
        return this.page.locator('.equipment-value .value-row')
            .filter({ has: this.page.locator('.value-label', { hasText: labelMap[equipParam] }) })
            .locator('.value-box');
    }

    /**
     * Equipment 값을 변경 후 검증하고, 성공/실패와 관계없이 원래 값으로 복원한다.
     */
    async changeAndRestore(equipParam: 'model' | 'name' | 'timeout', newValue: string) {
        const valueBox = this.valueBox(equipParam);
        await expect(valueBox).not.toHaveText(/^\s*$/);
        const defaultValue = (await valueBox.innerText()).trim();
        try {
            await this.equipState(equipParam, newValue, 'ok');
            await expect(valueBox).toHaveText(newValue);
        } finally {
            if ((await valueBox.innerText()).trim() !== defaultValue) {
                await this.equipState(equipParam, defaultValue, 'ok');
            }
            await expect.soft(valueBox, `${equipParam} 값이 원래 값(${defaultValue})으로 복원되어야 함`).toHaveText(defaultValue);
        }
    }

    /**
     * Equipment state
     */
    async equipState(equipParam: 'model' | 'name' | 'timeout', equipValue: string, option: 'ok' | 'cancel' | 'none') {
        const labelMap: Record<string, string> = {
            model: 'Equipment Model',
            name: 'Equipment Name',
            timeout: 'Transfer Timeout',
        };

        const targetLabel = labelMap[equipParam];
        if (!targetLabel) {
            throw new Error(`유효하지 않은 equipParam입니다: '${equipParam}'. ('model', 'name', 'timeout'만 가능)`);
        }

        // 1. 해당 파라미터 행의 .value-box 클릭
        const targetRow = this.page
            .locator('.equipment-value .value-row')
            .filter({ has: this.page.locator('.value-label', { hasText: targetLabel }) });

        await targetRow.locator('.value-box').click();

        // 2. 열린 다이얼로그(제목이 targetLabel인 모달) 지정
        const dialog = this.page.getByRole('dialog', { name: targetLabel });

        // 3. 값 입력 (다이얼로그 내부의 라벨과 연결된 input 탐색)
        if (equipValue !== 'none' && equipValue !== '') {
            const inputField = dialog.getByLabel(targetLabel);
            await inputField.fill(equipValue);
        }

        // 4. 다이얼로그 내부 버튼 클릭
        if (option === 'ok') {
            await dialog.getByRole('button', { name: 'OK', exact: true }).click();
        } else if (option === 'cancel') {
            await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
        } else if (option === 'none') {
            // 아무것도 클릭하지 않고 팝업 유지
        } else {
            throw new Error(`유효하지 않은 option입니다: '${option}'. ('ok', 'cancel', 'none'만 가능)`);
        }
    }
    
    /**
     * Service state 확인
     */
    async serviceState(serviceParam: string, option: string) {
        const menuPage = new MenuPage(this.page);
        // 원형 버튼들을 감싸고 있는 <ul> 영역을 선택
        // (속성 이름과 가변적인 flex 관련 클래스들을 조합하여 유일한 영역을 지정)
        const circleListArea = this.page.locator('ul.flex.gap-\\[6\\px\\]');

        if (serviceParam == "all" && option == "on") {
            // 전체 service on 확인
            await expect(circleListArea).toHaveScreenshot('all_service_on.png', { timeout: 5000 });
        } else if (serviceParam == "all" && option == "off") {
            // control 페이지 진입
            await menuPage.navigateTo('control');

            // 전체 service off 확인
            await expect(circleListArea).toHaveScreenshot('all_service_off.png', { timeout: 5000 }); 
        } else {
            // ❌ 실패 처리 후 즉시 함수를 종료하도록 return 추가
        }
        
        
    }
}
import { Page, expect, test } from '@playwright/test';
import { Common } from '@common';
import fs from 'fs';
import path from 'path';

export class MapView {
    private page: Page;
    
    constructor(page: Page) {
        this.page = page;
    }

    private async mapCenter() {
        const mapCanvas = this.page.locator('.canvas-wrapper canvas').first();
        await mapCanvas.waitFor({ state: 'visible' });

        const box = await mapCanvas.boundingBox();
        if (!box) {
            throw new Error('Map canvas is not available');
        }

        return {
            x: Math.round(box.x + box.width / 2),
            y: Math.round(box.y + box.height / 2),
        };
    }

    async clickZone(zoneID: string, button: 'left' | 'right' = 'left') {
        await this.searchZone(zoneID);
        await this.page.waitForTimeout(1000);
        const center = await this.mapCenter();
        await this.page.mouse.click(center.x, center.y, { button });
    }

    async doubleClickZone(zoneID: string) {
        await this.searchZone(zoneID);
        await this.page.waitForTimeout(1000);
        const center = await this.mapCenter();
        await this.page.mouse.dblclick(center.x, center.y);
    }

    async hoverZone(zoneID: string) {
        await this.searchZone(zoneID);
        await this.page.waitForTimeout(1000);
        const center = await this.mapCenter();
        await this.page.mouse.move(center.x, center.y);
    }

    async installCarrierInZone(zoneID: string, ensureMiniMapClosed = true) {
        if (ensureMiniMapClosed) {
            await this.miniMapOnOff('N');
        }
        await this.searchZone(zoneID);
        await this.page.waitForTimeout(1000);
        const center = await this.mapCenter();
        await this.installCarrier(center.x, center.y, false);
    }

    async addJunctionInZone(zoneID: string, ensureMiniMapClosed = true): Promise<string> {
        if (ensureMiniMapClosed) {
            await this.miniMapOnOff('N');
        }
        await this.searchZone(zoneID);
        await this.page.waitForTimeout(1000);
        const center = await this.mapCenter();
        return this.addJunction(center.x, center.y, false);
    }

    async setDestinationInZone(zoneID: string): Promise<string> {
        await this.searchZone(zoneID);
        await this.page.waitForTimeout(1000);
        const center = await this.mapCenter();
        return this.setDestination(center.x, center.y);
    }

    /**
     * 지도 미니맵의 개폐 상태를 판단하여 조건부로 켜거나 끄는 메서드
     * @param yn "Y" (미니맵 켜기 원함) 또는 "N" (미니맵 끄기 원함)
     */
    async miniMapOnOff(yn: string) {
        // Canvas 요소 지정 및 로딩 완료 대기
        const mapCanvas = this.page.locator('.canvas-wrapper canvas');
        await mapCanvas.waitFor({ state: 'visible' });

        // 렌더링 안정화를 위한 짧은 유예
        await this.page.waitForTimeout(1000);

        const currentTestInfo = test.info();
        const testFileDir = path.dirname(currentTestInfo.file);

        // 기본(열린) 상태를 기준으로 대조할 스냅샷 경로 조립
        const snapshotDir = path.join(testFileDir, 'snapshots', 'MINI_MAP');
        const snapshotPath = path.join(snapshotDir, 'map-mini-map-open.png');

        // 현재 화면의 캔버스 실시간 캡처 버퍼 획득
        const currentScreenshot = await mapCanvas.screenshot();

        // 기준 이미지가 없으면 디렉토리 생성 후 현재 기본(열림) 화면을 기준 이미지로 저장
        if (!fs.existsSync(snapshotPath)) {
            fs.mkdirSync(snapshotDir, { recursive: true });
            fs.writeFileSync(snapshotPath, currentScreenshot);
            console.log(`📸 기준 스냅샷이 없어 새로 생성했습니다: ${snapshotPath}`);
        }

        // 기준 열림 스냅샷 파일 로드 및 바이트 유격 대조
        const baselineScreenshot = fs.readFileSync(snapshotPath);
        const pixelByteDiff = Math.abs(baselineScreenshot.length - currentScreenshot.length);

        // 바이트 차이가 800바이트 이내라면 기준 이미지(열림 상태)와 동일하므로 '열림'으로 판정
        const isCurrentlyOpen = pixelByteDiff < 800;

        console.log(`🔍 [미니맵 모니터링] 바이트 차이 유격: ${pixelByteDiff}Bytes -> 현재 상태: ${isCurrentlyOpen ? '열림' : '닫힘'}`);

        // 목표 상태(yn)와 현재 상태(isCurrentlyOpen)를 대조하여 토글 필요 여부 판단
        let needToToggle = false;
        if (yn.toUpperCase() === 'Y' && !isCurrentlyOpen) {
            console.log('🔄 목표 상태: [열기(Y)]이나 현재 [닫힘] 상태이므로 클릭을 트리거합니다.');
            needToToggle = true;
        } else if (yn.toUpperCase() === 'N' && isCurrentlyOpen) {
            console.log('🔄 목표 상태: [닫기(N)]이나 현재 [열림] 상태이므로 클릭을 트리거합니다.');
            needToToggle = true;
        }

        // 조건 일치 시 우측 하단 정밀 마우스 클릭 동작 수행
        if (needToToggle) {
            const box = await mapCanvas.boundingBox();

            if (box) {
                const clickX = box.x + box.width - 15;
                const clickY = box.y + box.height - 15;

                console.log(`🎯 캔버스 우측 하단 좌표 조준 성공 -> X: ${clickX}, Y: ${clickY}`);

                await this.page.mouse.click(clickX, clickY);
                console.log('✅ 캔버스 내부 우측 최하단 영역을 클릭하여 미니맵 상태를 전환했습니다.');

                await this.page.waitForTimeout(1500);
            } else {
                console.error('❌ 캔버스 영역의 크기를 측정하지 못했습니다.');
            }
        } else {
            console.log(`✅ 미니맵이 이미 원하는 상태([${yn.toUpperCase()}])로 세팅되어 있어 클릭을 스킵합니다.`);
        }
    }

    async clickMiniMap(offsetX: number, offsetY: number) {
        // Canvas 요소 지정 및 대기
        const mapCanvas = this.page.locator('.canvas-wrapper canvas');
        await mapCanvas.waitFor({ state: 'visible' });

        // 렌더링 및 안정화를 위해 2초 대기
        await this.page.waitForTimeout(2000);

        // 현재 화면에서 캔버스의 시작 좌표와 크기 획득
        const box = await mapCanvas.boundingBox();

        // 받은 인자값으로 미니 맵 위치 계산 및 클릭
        if (box) {
            // 전달받은 offsetX, offsetY를 다이렉트로 계산식에 대입
            const finalClickX = box.x + box.width - offsetX; 
            const finalClickY = box.y + box.height - offsetY;
            
            console.log(`🎯 입력받은 오프셋 기반 좌표 계산 완료 -> X: ${finalClickX}, Y: ${finalClickY} (오프셋 X: ${offsetX}, Y: ${offsetY})`);

            // 마우스 정밀 클릭 수행
            await this.page.mouse.click(finalClickX, finalClickY);
            console.log('✅ 캔버스 내부 지정된 오프셋 영역을 클릭했습니다.');
            
            // 클릭 후 동작 연출을 위해 잠시 대기
            await this.page.waitForTimeout(1000);
        } else {
            console.error('❌ 하단 클릭 실행 실패: 캔버스 box 좌표 정보가 유효하지 않습니다.');
        }
    }

    async installCarrier(x: number, y: number, ensureMiniMapClosed = true) {

        const common = new Common(this.page);
        // Canvas 요소 지정 및 대기
        const mapCanvas = this.page.locator('.canvas-wrapper canvas');
        await mapCanvas.waitFor({ state: 'visible' });

        if (ensureMiniMapClosed) {
            await this.miniMapOnOff('N');
        }

        await this.page.waitForTimeout(1500);

        await this.page.mouse.click(x, y, { button: 'right' });
        await this.page.waitForTimeout(1000);

        // 우클릭 메뉴가 간헐적으로 열리지 않는 경우 재시도
        const popoverBox = this.page.locator('.popover-box');
        await expect(async () => {
            if (!(await popoverBox.isVisible())) {
                await this.page.mouse.click(x, y, { button: 'right' });
            }
            await expect(popoverBox).toBeVisible({ timeout: 1000 });
        }).toPass({ timeout: 10000 });

        // 팝업 박스 내부의 여러 item 중 'Install Carrier' 텍스트를 정확히 매칭하여 클릭
        await popoverBox.locator('.item', { hasText: 'Install Carrier' }).click();
        // 팝업 내부의 OK 버튼 클릭
        const installDialog = this.page.getByRole('dialog')
            .filter({ has: this.page.getByRole('button', { name: 'OK', exact: true }) })
            .last();
        await installDialog.getByRole('button', { name: 'OK', exact: true }).click();

        await this.page.waitForTimeout(3000);

        await common.alarmAllClear();

    }

    async addJunction(x: number, y: number, ensureMiniMapClosed = true): Promise<string> {
        // Canvas 요소 지정 및 대기
        const mapCanvas = this.page.locator('.canvas-wrapper canvas');
        await mapCanvas.waitFor({ state: 'visible' });

        if (ensureMiniMapClosed) {
            await this.miniMapOnOff('N');
        }
        await this.page.waitForTimeout(500); // 미니맵 닫힘 및 캔버스 안정화 대기

        const popoverBox = this.page.locator('.popover-box');

        // 팝업 박스가 나타날 때까지 우클릭 재시도 (간헐적 클릭 씹힘 방지)
        await expect(async () => {
            if (!(await popoverBox.isVisible())) {
                await this.page.mouse.click(x, y, { button: 'right' });
            }
            await expect(popoverBox).toBeVisible({ timeout: 1000 });
        }).toPass({ timeout: 10000 });

        // 'Add Junction' 메뉴 클릭 (등록 수행)
        await popoverBox.locator('.item', { hasText: 'Add Junction' }).click();

        // 서버 및 Canvas 백엔드에 데이터가 반영되고, 최초 팝업이 완전히 닫힐 때까지 대기
        await popoverBox.waitFor({ state: 'hidden', timeout: 3000 });
        await this.page.waitForTimeout(1000);

        // 재확인을 위해 동일 좌표 우클릭 (역시 팝업이 뜰 때까지 재시도)
        await expect(async () => {
            if (!(await popoverBox.isVisible())) {
                await this.page.mouse.click(x, y, { button: 'right' });
            }
            await expect(popoverBox).toBeVisible({ timeout: 1000 });
        }).toPass({ timeout: 10000 });

        // 'Add Junction: 숫자' 형태로 메뉴가 변경되었는지 확인
        const junctionItem = popoverBox.locator('.item', { hasText: 'Add Junction:' });
        await expect(junctionItem).toBeVisible({ timeout: 3000 });
        await expect(junctionItem).toContainText(/Add Junction:\s*\d+/);

        // 후속 테스트(예: 삭제 등)나 로그 확인을 위해 생성된 ID 번호를 추출하여 리턴
        const fullText = await junctionItem.innerText();
        const match = fullText.match(/\d+/);
        const junctionId = match ? match[0] : '';
        
        console.log(`✅ Junction 등록 및 재확인 완료 (생성된 ID: ${junctionId})`);
        
        // 다른 곳을 클릭하여 테스트 진행에 방해 안 되게 재확인 팝업을 닫아줌
        const mapBox = await mapCanvas.boundingBox();
        if (!mapBox) {
            throw new Error('Map canvas is not available');
        }
        await this.page.mouse.click(Math.round(mapBox.x + 10), Math.round(mapBox.y + 10));
        await this.page.keyboard.press('Escape');
        await expect(popoverBox).toBeHidden({ timeout: 3000 });
        
        return junctionId;
    }

    async setDestination(x: number, y: number): Promise<string> {
        // Canvas 요소 지정 및 대기
        const mapCanvas = this.page.locator('.canvas-wrapper canvas');
        await mapCanvas.waitFor({ state: 'visible' });

        await this.miniMapOnOff('N');
        
        // 최초 우클릭하여 메뉴 열기
        await this.page.mouse.click(x, y, { button: 'right' });

        // 우클릭 후 팝업 박스가 화면에 나타날 때까지 대기
        const popoverBox = this.page.locator('.popover-box');
        await popoverBox.waitFor({ state: 'visible', timeout: 3000 });

        // 'Set Destination' 메뉴 클릭 (등록 수행)
        await popoverBox.locator('.item', { hasText: 'Set Destination' }).click(); 

        // ✨ 중요: 서버 및 Canvas 백엔드에 데이터가 반영되고, 최초 팝업이 완전히 닫힐 때까지 대기
        await popoverBox.waitFor({ state: 'hidden', timeout: 3000 });
        await this.page.waitForTimeout(1000); // 캔버스 갱신 유예 시간

        // 재확인을 위해 동일 좌표 우클릭 (새로 생성된 Junction 위를 우클릭하게 됨)
        await this.page.mouse.click(x, y, { button: 'right' });
        await popoverBox.waitFor({ state: 'visible', timeout: 3000 });

        // 'Set Destination' 메뉴가 변경되었는지 확인
        const destinationItem = popoverBox.locator('.item', { hasText: 'Set Destination' });
        
        // 화면에 정상 노출되는지 검증
        await expect(destinationItem).toBeVisible({ timeout: 3000 });
        // 기존 /Set Destination/ 검증은 메뉴 라벨 자체와 항상 일치하는 무의미한 단언이었음 → 설정된 Zone ID 가 표시되는지 확인
        await expect(destinationItem).toContainText(/Set Destination:\s*\d+/);

        // 후속 테스트(예: 삭제 등)나 로그 확인을 위해 생성된 ID 번호를 추출하여 리턴
        const fullText = await destinationItem.innerText();
        const match = fullText.match(/\d+/);
        const destinationId = match ? match[0] : '';
        
        console.log(`✅ Destination 설정 및 재확인 완료 (생성된 ID: ${destinationId})`);
        
        // 다른 곳을 클릭하여 테스트 진행에 방해 안 되게 재확인 팝업을 닫아줌
        const mapBox = await mapCanvas.boundingBox();
        if (!mapBox) {
            throw new Error('Map canvas is not available');
        }
        await this.page.mouse.click(Math.round(mapBox.x + 10), Math.round(mapBox.y + 10));
        await this.page.keyboard.press('Escape');
        await expect(popoverBox).toBeHidden({ timeout: 3000 });
        
        return destinationId;
    }

    async clear(zoneID: string) {
        // Canvas 요소 지정 및 대기
        const mapCanvas = this.page.locator('.canvas-wrapper canvas');
        await mapCanvas.waitFor({ state: 'visible' });

        await this.miniMapOnOff('N');
        await this.searchZone(zoneID);
        await this.page.waitForTimeout(1000);
        const center = await this.mapCenter();

        // 최초 우클릭하여 메뉴 열기
        await this.page.mouse.click(center.x, center.y, { button: 'right' });

        // 우클릭 후 팝업 박스가 화면에 나타날 때까지 대기
        const popoverBox = this.page.locator('.popover-box');
        await popoverBox.waitFor({ state: 'visible', timeout: 3000 });

        // 'Clear' 메뉴 클릭 (초기화 수행)
        await popoverBox.locator('.item', { hasText: 'Clear' }).click(); 

        // ✨ [검증 단계 시작] 'Clear' 클릭 후 기존 팝업이 완전히 닫힐 때까지 대기
        await popoverBox.waitFor({ state: 'hidden', timeout: 3000 });
        await this.page.waitForTimeout(1000); // 캔버스 그래픽 및 데이터 반영 유예 시간

        // 상태 재확인을 위해 동일한 Zone 중앙을 다시 우클릭
        await this.page.mouse.click(center.x, center.y, { button: 'right' });
        await popoverBox.waitFor({ state: 'visible', timeout: 3000 });

        // Add Junction 값이 'none'으로 바뀌었는지 확인 (정확히 none이 포함되어 있는지 확인)
        const junctionClearItem = popoverBox.locator('.item', { hasText: 'Add Junction: none' });
        await expect(junctionClearItem).toBeVisible({ timeout: 3000 });

        // Set Destination 값도 'none'인지 확인
        const destinationClearItem = popoverBox.locator('.item', { hasText: 'Set Destination: none' });
        await expect(destinationClearItem).toBeVisible({ timeout: 3000 });

        console.log('✅ Clear 기능 정상 작동 확인: 두 값 모두 none으로 초기화되었습니다.');

        // 검증 완료 후 다음 테스트에 방해되지 않도록 여백을 클릭해 팝업을 닫아줌
        const canvasBox = await mapCanvas.boundingBox();
        if (!canvasBox) {
            throw new Error('Map canvas is not available');
        }
        await this.page.mouse.click(Math.round(canvasBox.x + 10), Math.round(canvasBox.y + 10));
    }

    async searchZone(zoneID: string) {
        // Canvas 요소 지정 및 대기
        const mapCanvas = this.page.locator('.canvas-wrapper canvas');
        await mapCanvas.waitFor({ state: 'visible' });
        
        // 동적 id 대신 type="number" 속성으로 검색 입력창 지정
        const searchInput = this.page.locator('input.el-input__inner[type="number"]').first();

        // 화면 갱신으로 입력값이 지워진 채 검색되는 경우가 있어(MON_0062 간헐 실패),
        // 값이 반영된 것을 확인한 뒤 검색 버튼을 누르고 실패 시 재시도한다.
        await expect(async () => {
            await searchInput.click();
            await searchInput.fill(zoneID);
            await expect(searchInput).toHaveValue(zoneID, { timeout: 1000 });
            await this.page.locator('.el-button.is-circle').click();
            await expect(searchInput).toHaveValue(zoneID, { timeout: 1000 });
        }).toPass({ timeout: 10000 });
    }

}
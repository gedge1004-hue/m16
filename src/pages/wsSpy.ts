import { Page, expect } from '@playwright/test';

export type WsDirection = 'sent' | 'recv';

export interface WsFrame {
    dir: WsDirection;
    text: string;
    time: number;
}

/**
 * GUI <-> 서버 WebSocket 프레임을 기록/차단하는 유틸.
 * - 이 GUI는 REST가 아닌 WebSocket(MessageID 기반)으로 통신하므로,
 *   "무엇이 서버로 전송되었는가"를 검증하려면 프레임 단위 확인이 필요하다.
 * - block()으로 지정한 메시지는 서버로 전달하지 않는다(파괴적 요청 재현 시 실제 반영 방지).
 * 반드시 page.goto() 이전에 attach() 해야 한다.
 */
export class WsSpy {
    readonly frames: WsFrame[] = [];
    readonly blocked: string[] = [];
    private blockers: Array<(text: string) => boolean> = [];

    constructor(private page: Page) {}

    /**
     * @param mode 'observe' (기본): 브라우저 WebSocket 을 그대로 두고 프레임만 관찰 (차단 불가)
     *             'intercept'   : routeWebSocket 으로 중계하여 block() 지정 메시지를 서버로 보내지 않음
     * ※ intercept 모드에서는 서버가 TaskHistoryReq 에 응답하지 않는 현상이 있어(중계 연결 특성),
     *   차단이 필요 없는 검증은 observe 모드를 사용한다.
     */
    async attach(mode: 'observe' | 'intercept' = 'observe') {
        if (mode === 'observe') {
            this.page.on('websocket', ws => {
                ws.on('framesent', f => this.record('sent', String(f.payload)));
                ws.on('framereceived', f => this.record('recv', String(f.payload)));
            });
            return;
        }
        await this.page.routeWebSocket(/.*/, ws => {
            const server = ws.connectToServer();
            ws.onMessage(message => {
                const text = String(message);
                if (!text.includes('SyncTimeReq')) {
                    this.frames.push({ dir: 'sent', text, time: Date.now() });
                }
                if (this.blockers.some(isBlocked => isBlocked(text))) {
                    this.blocked.push(text);
                    return;
                }
                server.send(message);
            });
            server.onMessage(message => {
                const text = String(message);
                if (!text.includes('SyncTimeRsp')) {
                    this.frames.push({ dir: 'recv', text, time: Date.now() });
                }
                ws.send(message);
            });
        });
    }

    private record(dir: WsDirection, text: string) {
        if (!/SyncTime(Req|Rsp)/.test(text)) {
            this.frames.push({ dir, text, time: Date.now() });
        }
    }

    /** (intercept 모드 전용) MessageID가 일치하고 추가 조건을 만족하는 송신 메시지를 서버로 보내지 않는다. */
    block(messageId: string, predicate: (data: any) => boolean = () => true) {
        this.blockers.push(text => WsSpy.parse(text)
            .some(msg => msg?.MessageID === messageId && predicate(msg.MessageData)));
    }

    /** 지정 시점 이후 송신된 메시지의 MessageData 목록 */
    sentData(messageId: string, since = 0): any[] {
        return this.collect('sent', messageId, since);
    }

    receivedData(messageId: string, since = 0): any[] {
        return this.collect('recv', messageId, since);
    }

    /** 지정 시점 이후 MessageID 응답을 수신할 때까지 대기 후 마지막 MessageData 반환 */
    async waitForReceived(messageId: string, since: number, timeout = 10000): Promise<any> {
        await expect.poll(() => this.receivedData(messageId, since).length, {
            message: `WebSocket 응답 ${messageId} 수신 대기`,
            timeout,
        }).toBeGreaterThan(0);
        const list = this.receivedData(messageId, since);
        return list[list.length - 1];
    }

    private collect(dir: WsDirection, messageId: string, since: number): any[] {
        return this.frames
            .filter(f => f.dir === dir && f.time >= since && f.text.includes(`"${messageId}"`))
            .flatMap(f => WsSpy.parse(f.text))
            .filter(msg => msg?.MessageID === messageId)
            .map(msg => msg.MessageData);
    }

    /** 서버는 단일 객체 또는 배열로 묶어서 보내므로 둘 다 처리 */
    private static parse(text: string): any[] {
        try {
            const json = JSON.parse(text);
            return Array.isArray(json) ? json : [json];
        } catch {
            return [];
        }
    }
}

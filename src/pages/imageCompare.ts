import { Page } from '@playwright/test';

/**
 * 두 PNG 버퍼의 픽셀 차이 비율(0~1)을 계산한다.
 * - Buffer.equals() 의 바이트 완전일치 비교는 안티앨리어싱/렌더링 미세 차이에도 실패하므로
 *   "변화 있음 / 원상복구됨" 판정에는 허용 오차가 있는 비율 비교를 사용한다.
 * - 외부 PNG 디코더 의존성 없이 브라우저 canvas 로 디코딩한다.
 * @param channelThreshold 채널별 차이가 이 값(0~255)을 넘을 때만 다른 픽셀로 간주
 */
export async function pixelDiffRatio(page: Page, a: Buffer, b: Buffer, channelThreshold = 32): Promise<number> {
    return page.evaluate(async ({ a64, b64, threshold }) => {
        const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = `data:image/png;base64,${src}`;
        });
        const [imgA, imgB] = await Promise.all([load(a64), load(b64)]);
        if (imgA.width !== imgB.width || imgA.height !== imgB.height) return 1;
        const read = (img: HTMLImageElement) => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d')!;
            ctx.drawImage(img, 0, 0);
            return ctx.getImageData(0, 0, img.width, img.height).data;
        };
        const da = read(imgA);
        const db = read(imgB);
        let diff = 0;
        for (let i = 0; i < da.length; i += 4) {
            if (Math.abs(da[i] - db[i]) > threshold
                || Math.abs(da[i + 1] - db[i + 1]) > threshold
                || Math.abs(da[i + 2] - db[i + 2]) > threshold) {
                diff++;
            }
        }
        return diff / (da.length / 4);
    }, { a64: a.toString('base64'), b64: b.toString('base64'), threshold: channelThreshold });
}

/**
 * 화면(캡처 함수 결과)이 quietMs 동안 변하지 않을 때까지 기다린 뒤 마지막 캡처를 반환한다.
 * - 모터 이동 직후 STAND_STILL 배지가 이동 시작 전에도 보여, 고정 대기 후 1회 캡처는 이동 중 화면을 잡을 수 있음
 */
export async function captureStable(
    page: Page,
    capture: () => Promise<Buffer>,
    quietMs = 2000,
    timeout = 20000,
): Promise<Buffer> {
    let last = await capture();
    let stableSince = Date.now();
    const deadline = Date.now() + timeout;
    while (Date.now() - stableSince < quietMs && Date.now() < deadline) {
        await page.waitForTimeout(400);
        const current = await capture();
        if ((await pixelDiffRatio(page, current, last)) > 0) {
            last = current;
            stableSince = Date.now();
        }
    }
    return last;
}

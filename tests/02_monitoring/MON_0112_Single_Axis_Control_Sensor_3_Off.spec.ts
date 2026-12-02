import { test } from '@playwright/test';
import {
    abortAllCarriers,
    abortCarrier,
    expectSensorStatus,
    installCarrierForSensor,
    setupSensorTest,
} from '@sensorTestUtils';

test('MON_0112 Single Axis Control - Sensor 3 Off', async ({ page }) => {
    const { mapView } = await setupSensorTest(page);
    await expectSensorStatus(page, 3, 'OFF');

    try {
        await installCarrierForSensor(mapView, 3);
        await expectSensorStatus(page, 3, 'ON');
        await abortCarrier(page);
        await expectSensorStatus(page, 3, 'OFF');
    } finally {
        await abortAllCarriers(page);
    }
});

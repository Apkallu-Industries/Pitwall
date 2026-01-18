// backend/tests/test-automation.cjs
// Verification Ritual for UAF Phase 1

const automationManager = require('../services/AutomationManager.cjs');

async function runTest() {
    console.log('--- UAF PHASE 1 VERIFICATION START ---');

    // 1. Initialize for ACC
    automationManager.init('acc');

    // Wait a moment for AHK to spawn
    setTimeout(async () => {
        console.log('\n2. Testing SET_PIT_FUEL (35L)...');
        const res1 = await automationManager.dispatch('SET_PIT_FUEL', { amount: 35 });
        console.log('Result:', res1);

        console.log('\n3. Testing OPEN_MFD...');
        const res2 = await automationManager.dispatch('OPEN_MFD');
        console.log('Result:', res2);

        console.log('\n4. Testing iRacing Native Fallback...');
        automationManager.init('iracing');
        const res3 = await automationManager.dispatch('EXECUTE_PITSTOP');
        console.log('Result:', res3);

        console.log('\n--- UAF PHASE 1 VERIFICATION COMPLETE ---');
        console.log('Check the console for [AHK] logs to confirm reception.');

        // Cleanup
        automationManager.stop();
        process.exit(0);
    }, 2000);
}

runTest();

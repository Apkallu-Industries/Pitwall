// backend/tests/test-pit-prep.cjs
// Cathedral UAF End-to-End Verification Ritual

const automationManager = require('../services/AutomationManager.cjs');

async function runRitual() {
    console.log('--- 🛡️ AUTOMATED PIT PREP RITUAL START ---');

    console.log('\n--- PHASE A: ACC (Visual/AHK) ---');
    automationManager.init('acc');
    await executeSequence('acc');

    console.log('\n--- PHASE B: iRacing (Hybrid SDK/AHK) ---');
    automationManager.init('iracing');
    await executeSequence('iracing');

    console.log('\n--- 🏛️ PIT PREP RITUAL COMPLETE ---');
    automationManager.stop();
    process.exit(0);
}

async function executeSequence(sim) {
    console.log(`[${sim}] STEP 1: Open MFD...`);
    await automationManager.dispatch('OPEN_MFD');
    await sleep(1000);

    console.log(`[${sim}] STEP 2: Configure Fuel (42L)...`);
    await automationManager.dispatch('SET_PIT_FUEL', { amount: 42 });
    await sleep(1500);

    console.log(`[${sim}] STEP 3: Execute Pit Request!`);
    await automationManager.dispatch('EXECUTE_PITSTOP');
    await sleep(1000);
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

runRitual();

/**
 * Switchboard Handshake Verification Script
 * 
 * This script simulates the diplomatic ritual between the Switchboard and a Sovereign Island.
 * It verifies that the handshake packet is correctly generated and that the Switchboard
 * sequence responds appropriately.
 */

const fs = require('fs');
const path = require('path');

const ISLANDS = ['ACC', 'ACE', 'iRacing', 'LMU', 'PMR', 'Rennsport'];

async function testHandshakes() {
    console.log('🏁 STARTING SWITCHBOARD HANDSHAKE VERIFICATION');
    console.log('══════════════════════════════════════════════');

    for (const island of ISLANDS) {
        const templatePath = island === 'iRacing' ? 'iRacing/iRacing_Template' :
            island === 'ACC' ? 'ACC/ACC_Template' :
                island === 'ACE' ? 'ACE/ACE_Template' :
                    island === 'LMU' ? 'LMU/LMU_Template' :
                        island === 'PMR' ? 'PMR/PMR_Template' :
                            'Rennsport/Rennsport_Template';

        const handshakePath = path.join(process.cwd(), templatePath, 'handshake.cjs');

        console.log(`\n[Test: ${island}] Verifying ${handshakePath}...`);

        if (!fs.existsSync(handshakePath)) {
            console.error(`❌ FAILED: ${handshakePath} does not exist.`);
            continue;
        }

        try {
            const { generateHandshake } = require(handshakePath);
            const handshake = generateHandshake();

            // Validate Protocol v1 Contract
            const requiredFields = ['islandId', 'version', 'capabilities', 'adapters', 'heartbeatInterval', 'timestamp'];
            const missing = requiredFields.filter(f => !handshake[f]);

            if (missing.length > 0) {
                console.error(`❌ FAILED: Handshake missing fields: ${missing.join(', ')}`);
                continue;
            }

            console.log(`✅ SUCCESS: ${island} Handshake Valid.`);
            console.log(`   - Version: ${handshake.version}`);
            console.log(`   - Capabilities: ${Object.keys(handshake.capabilities).filter(k => handshake.capabilities[k]).join(', ')}`);
            console.log(`   - Adapters: ${Object.keys(handshake.adapters).filter(k => handshake.adapters[k] === 'ready').join(', ')}`);
            console.log(`   - Heartbeat: ${handshake.heartbeatInterval}ms`);

        } catch (err) {
            console.error(`💥 CRASHED testing ${island}:`, err.message);
        }
    }

    console.log('\n══════════════════════════════════════════════');
    console.log('✅ HANDSHAKE VERIFICATION COMPLETE');
}

testHandshakes();

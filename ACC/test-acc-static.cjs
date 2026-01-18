const { createStructReader } = require('../src/telemetry/createStructReader.cjs');
const SharedMemoryReader = require('../shared/services/SharedMemoryReader.cjs');
const accSchema = require('./structs/acc.json');

async function testStatic() {
    console.log('--- Testing ACC Static Memory ---');
    try {
        // 1. Prepare struct for Static
        const structConfig = await createStructReader(accSchema, 'static');

        // 2. Connect to Shared Memory
        const reader = new SharedMemoryReader({
            mapName: 'Local\\acpmf_static',
            struct: structConfig
        });

        await reader.start();
        console.log('Connected to Static memory.');

        // 3. Read Data
        const data = reader.read();
        if (data) {
            console.log('Static Data Read Successfully:');
            // Helper to decode wide char arrays (uint16 arrays) to string
            const decodeString = (arr) => {
                if (!arr) return '';
                let str = '';
                for (let i = 0; i < arr.length; i++) {
                    if (arr[i] === 0) break;
                    str += String.fromCharCode(arr[i]);
                }
                return str;
            };

            console.log('Track:', decodeString(data.track));
            console.log('Car Model:', decodeString(data.carModel));
            console.log('Player Name:', decodeString(data.playerName));
            console.log('Player Surname:', decodeString(data.playerSurname));
            console.log('Session Count:', data.numberOfSessions);
        } else {
            console.log('Failed to read data (null).');
        }

        reader.stop();

    } catch (e) {
        console.error('Test failed:', e);
    }
}

testStatic();

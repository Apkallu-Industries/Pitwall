/**
 * ACC Sovereign Reader (Koffi Edition)
 * 
 * High-performance, zero-allocation native reader.
 * 100% isolated and sovereign. Satisfies Cathedral Law.
 */

const { createKoffiStruct, SovereignMemoryReader } = require('./acc-koffi-bridge.cjs');
const AccTicker = require('./acc-ticker.cjs');
const accSchema = require('../structs/acc.json');

const MAP_NAME_PHYSICS = 'Local\\acpmf_physics';
const MAP_NAME_GRAPHICS = 'Local\\acpmf_graphics';
const MAP_NAME_STATIC = 'Local\\acpmf_static';

let ticker = null;
let lastSample = null;
let readers = { physics: null, graphics: null, static: null };

/**
 * Decodes UTF-16 (uint16_t array) from ACC shared memory.
 */
function decodeUTF16(arr) {
  if (!arr || !Array.isArray(arr)) return '';
  let str = '';
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === 0) break;
    str += String.fromCharCode(arr[i]);
  }
  return str.trim();
}

async function startACCReader(onData) {
  if (ticker) return;

  console.log('[acc] 🏛️  Initializing Sovereign Koffi Engine...');

  try {
    // 1. Define Structs (Sovereign Koffi)
    const physicsConf = await createKoffiStruct(accSchema, 'physics');
    const graphicsConf = await createKoffiStruct(accSchema, 'graphics');
    const staticConf = await createKoffiStruct(accSchema, 'static');

    // 2. Initialize Sovereign Readers
    readers.physics = new SovereignMemoryReader(MAP_NAME_PHYSICS, physicsConf);
    readers.graphics = new SovereignMemoryReader(MAP_NAME_GRAPHICS, graphicsConf);
    readers.static = new SovereignMemoryReader(MAP_NAME_STATIC, staticConf);

    // 3. Connect to Shared Memory
    await readers.physics.start();
    await readers.graphics.start();
    await readers.static.start();

    // 4. Read Meta-Context (Static)
    const staticData = readers.static.read();
    const sessionId = `acc_${Date.now()}`;

    const emitSession = () => {
      if (!onData || !staticData) return;
      onData({
        type: 'sessionInfo',
        sessionId: sessionId,
        trackName: decodeUTF16(staticData.track),
        carName: decodeUTF16(staticData.carModel),
        driverName: `${decodeUTF16(staticData.playerName)} ${decodeUTF16(staticData.playerSurname)}`,
        raw: staticData
      });
    };

    emitSession();

    // 5. Start Sovereign Heartbeat (60Hz)
    ticker = new AccTicker((delta) => {
      try {
        const physics = readers.physics.read();
        const graphics = readers.graphics.read();

        if (!physics || !graphics) return;

        const frame = {
          type: 'telemetry:frame',
          timestamp: Date.now(),
          sessionId: sessionId,
          physics: physics,
          graphics: graphics,
          static: staticData
        };

        if (onData) onData(frame);
        lastSample = frame;

        // Keepalive session info every ~3 seconds
        if (ticker.tickCount % 180 === 0) emitSession();

      } catch (tickErr) {
        // Silently handle transient read errors
      }
    }, 16); // ~60Hz

    ticker.start();
    console.log('[acc] 🟢 Sovereign Engine Active.');

  } catch (err) {
    console.error('[acc] ❌ Sovereign Engine stalled:', err.message);
    throw err;
  }
}

function stopACCReader() {
  if (ticker) {
    ticker.stop();
    ticker = null;
  }
  if (readers.physics) readers.physics.stop();
  if (readers.graphics) readers.graphics.stop();
  if (readers.static) readers.static.stop();
  console.log('[acc] 🛑 Sovereign Engine shutdown.');
}

function getLastACCSample() {
  return lastSample;
}

module.exports = {
  startACCReader,
  stopACCReader,
  getLastACCSample
};

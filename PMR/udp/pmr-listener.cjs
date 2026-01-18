const dgram = require('dgram');
const emitter = require('../../shared/services/backendEmitter.cjs');
const { decodeRaceInfo, decodeParticipant, decodeTelemetryPacket, UDPPacketType } = require('./pmr-parser.cjs');
const { normalizePMRTelemetry } = require('./pmr-normalize.cjs');

// Graceful shutdown handling for the UDP listener
process.on('SIGINT', () => {
  console.info('[pmr] Received SIGINT, shutting down listener');
  stopSocket();
});
process.on('SIGTERM', () => {
  console.info('[pmr] Received SIGTERM, shutting down listener');
  stopSocket();
});

let socket = null;
let lastSample = null; // Stores the most recent normalized sample

const DEFAULT_HOST = '0.0.0.0'; // Bind to all interfaces
const DEFAULT_PORT = 7576;
const MULTICAST_GROUP = '224.0.0.150';

let sessionState = {
  raceInfo: null,
  participants: new Map(), // vehicleId -> participantData
};

function stopSocket() {
  if (socket) {
    try {
      socket.close();
      console.info('[pmr] socket closed');
    } catch (err) {
      console.error('[pmr] error closing socket:', err.message);
    }
    socket = null;
  }
  // Clear session state
  sessionState.raceInfo = null;
  sessionState.participants.clear();
  lastSample = null;
}

async function startPMR({ host = DEFAULT_HOST, port = DEFAULT_PORT, multicast = MULTICAST_GROUP } = {}) {
  stopSocket();
  socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

  socket.on('message', (msg, rinfo) => {
    // Emit raw packet for low-level sniffers
    emitter.emit('telemetry:packet', {
      game: 'pmr',
      data: msg,
      rinfo
    });

    // Basic sanity check: ensure we have at least a type byte and version
    if (!msg || msg.length < 3) {
      console.warn('[pmr] Received malformed packet (too short)');
      return;
    }

    try {
      const type = msg.readUInt8(0);
      let normalized = null;

      if (type === UDPPacketType.RaceInfo) {
        // Validate minimal size for RaceInfo packet (type + version + at least one string length byte)
        if (msg.length < 10) {
          console.warn('[pmr] RaceInfo packet too short, skipping');
        } else {
          sessionState.raceInfo = decodeRaceInfo(msg);
          console.debug(`[pmr] 🏁 RaceInfo: ${sessionState.raceInfo.track} - ${sessionState.raceInfo.session}`);
        }
      } else if (type === UDPPacketType.ParticipantRaceState) {
        if (msg.length < 20) {
          console.warn('[pmr] ParticipantRaceState packet too short, skipping');
        } else {
          const participant = decodeParticipant(msg);
          sessionState.participants.set(participant.vehicleId, participant);
        }
      } else if (type === UDPPacketType.ParticipantVehicleTelemetry) {
        try {
          const telemetry = decodeTelemetryPacket(msg);
          const participant = sessionState.participants.get(telemetry.vehicleId);
          normalized = normalizePMRTelemetry(telemetry, participant, sessionState.raceInfo);
        } catch (innerErr) {
          console.warn('[pmr] Failed to decode telemetry packet:', innerErr.message);
        }
      } else {
        console.warn(`[pmr] Received unknown packet type ${type}, ignoring`);
      }

      if (normalized) {
        lastSample = normalized;
        emitter.emit('telemetry:sample', normalized);
      }
    } catch (err) {
      console.error(`[pmr] ❌ Unexpected error processing packet:`, err.message);
    }
  });

  socket.on('error', (err) => {
    console.error('[pmr] socket error', err);
  });

  await new Promise((resolve, reject) => {
    socket.once('listening', () => {
      if (multicast) {
        try {
          socket.addMembership(multicast);
          console.info(`[pmr] joined multicast group ${multicast}`);
        } catch (err) {
          console.warn(`[pmr] failed to join multicast group ${multicast}:`, err.message);
        }
      }
      resolve();
    });
    socket.once('error', reject);
    socket.bind(port, host || DEFAULT_HOST);
  });

  console.info(`[pmr] listening on ${host}:${port}`);

  return () => {
    stopSocket();
  };
}

async function testPMR({ host = DEFAULT_HOST, port = DEFAULT_PORT } = {}) {
  // If already listening and we have a recent sample, return it
  if (socket && lastSample && Date.now() - (lastSample.timestamp || 0) < 3000) {
    return { success: true, dataReceived: true, sample: lastSample };
  }

  // If not listening, spin up a temporary listener
  const tempSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

  const result = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      tempSocket.close();
      resolve({ success: true, dataReceived: false, error: 'No data within timeout' });
    }, 1500);

    tempSocket.on('message', (msg, _rinfo) => {
      clearTimeout(timer);
      try {
        const type = msg.readUInt8(0);
        const typeName = Object.keys(UDPPacketType).find(k => UDPPacketType[k] === type) || 'Unknown';

        tempSocket.close();
        resolve({
          success: true,
          dataReceived: true,
          sample: {
            ts: Date.now(),
            packetType: type,
            packetName: typeName,
            length: msg.length
          }
        });
      } catch (err) {
        tempSocket.close();
        resolve({ success: false, dataReceived: false, error: 'Parse error: ' + err.message });
      }
    });

    tempSocket.on('error', (err) => {
      clearTimeout(timer);
      resolve({ success: false, dataReceived: false, error: err.message });
    });

    const multicast = MULTICAST_GROUP;
    if (multicast) {
      try {
        tempSocket.addMembership(multicast);
      } catch (e) { }
    }
    tempSocket.bind(port, host);
  });

  return result;
}

function getLastPMRSample() {
  return lastSample;
}

module.exports = {
  startPMR,
  testPMR,
  getLastPMRSample
};

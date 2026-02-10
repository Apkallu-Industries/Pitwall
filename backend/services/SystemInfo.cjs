// backend/services/SystemInfo.cjs
const si = require('systeminformation');
const os = require('os');
const { exec } = require('child_process');
const { matchDevice } = require('./DeviceRegistry.cjs');
const path = require('path');
const mozaNativePath = path.resolve(__dirname, '..', '..', 'MOZA_SDK', 'adapter', 'moza-adapter-native.cjs');
const { getMozaHardwareProfile, pollMozaTelemetry } = require(mozaNativePath);

/**
 * Timeout wrapper for Promise
 */
const withTimeout = (promise, ms, timeoutValue = { status: 'timed_out' }) => {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(timeoutValue), ms))
  ]);
};

/**
 * Async Network Ping (Non-blocking)
 */
let lastNetworkStats = { latencyMs: null, speedMbps: 0 };
async function probeNetwork() {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') return resolve();
    // Just a quick ping to 1.1.1.1 (Cloudflare)
    exec('ping -n 1 1.1.1.1', (err, stdout) => {
      if (err) return resolve();
      const match = stdout.match(/time=(\d+)ms/);
      if (match) {
        lastNetworkStats.latencyMs = parseInt(match[1]);
      }
      resolve();
    });
  });
}

/**
 * WMIC Fallback for GPU (Windows)
 */
async function getGpuWmic() {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') return resolve(null);
    exec('wmic path win32_VideoController get name,AdapterRAM', (err, stdout) => {
      if (err || !stdout) return resolve(null);
      const lines = stdout.trim().split('\n').filter(l => l.trim() && !l.includes('Name'));
      if (lines.length > 0) {
        const parts = lines[0].trim().split(/\s{2,}/);
        const name = parts[0];
        const ramBytes = parseInt(parts[1]) || 0;
        resolve({
          model: name,
          vramGb: Math.round(ramBytes / (1024 ** 3) * 10) / 10
        });
      } else resolve(null);
    });
  });
}

/**
 * WMIC Fallback for USB/HID Devices (Windows)
 */
async function getUsbWmic() {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') return resolve([]);
    exec('wmic path win32_PnPEntity get name,DeviceID,Manufacturer', (err, stdout) => {
      if (err || !stdout) return resolve([]);
      const devices = [];
      const lines = stdout.trim().split('\n').filter(l => l.trim() && !l.includes('DeviceID'));

      for (const line of lines) {
        const parts = line.trim().split(/\s{2,}/);
        if (parts.length < 2) continue;

        const name = parts[0];
        const deviceId = parts[1] || "";
        const manufacturer = parts[2] || "Unknown";

        const vidMatch = deviceId.match(/VID_([0-9A-Fa-f]{4})/);
        const pidMatch = deviceId.match(/PID_([0-9A-Fa-f]{4})/);

        if (vidMatch && pidMatch) {
          devices.push({
            name,
            manufacturer,
            vendorId: vidMatch[1],
            productId: pidMatch[1],
            id: `${vidMatch[1]}:${pidMatch[1]}`
          });
        }
      }
      resolve(devices);
    });
  });
}

/**
 * WMIC Fallback for CPU (Windows)
 */
async function getCpuWmic() {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') return resolve(null);
    exec('wmic cpu get name,NumberOfCores,NumberOfLogicalProcessors', (err, stdout) => {
      if (err || !stdout) return resolve(null);
      const lines = stdout.trim().split('\n').filter(l => l.trim() && !l.includes('Name'));
      if (lines.length > 0) {
        const parts = lines[0].trim().split(/\s{2,}/);
        resolve({
          brand: parts[0],
          physicalCores: parseInt(parts[1]),
          cores: parseInt(parts[2])
        });
      } else resolve(null);
    });
  });
}

async function getSystemInfo() {
  const info = {
    gpu: { model: 'Detecting...', vramGb: 0, totalVramGb: 0, gpuCount: 0 },
    ram: { total: 0, totalGb: 0, type: 'DDR', speed: 0 },
    cpu: { model: 'Detecting...', cores: 0, threads: 0, speed: 0 },
    storage: { type: 'SSD', name: 'Disk' },
    storageInventory: [],
    network: lastNetworkStats,
    os: { platform: os.platform(), release: os.release(), arch: os.arch() },
    controllers: { allDevices: [], summary: 'Probing Bus...' }
  };

  // Background network probe initialization
  probeNetwork();

  try {
    const rawTotalMem = os.totalmem();
    info.ram.total = Math.round(rawTotalMem / (1024 * 1024 * 1024));
    info.ram.totalGb = info.ram.total;

    // Parallel Sensor Sweep
    const [graphics, cpu, memLayout, disk, blockDevs, usbRaw, controllersRaw] = await Promise.allSettled([
      withTimeout(si.graphics(), 5000),
      withTimeout(si.cpu(), 5000),
      withTimeout(si.memLayout(), 4000),
      withTimeout(si.diskLayout(), 4000),
      withTimeout(si.blockDevices(), 4000),
      withTimeout(si.usb(), 5000),
      withTimeout(si.controllers ? si.controllers.controller() : Promise.resolve([]), 5000)
    ]);
    const mozaProfile = { status: 'fulfilled', value: null };

    // --- GPU LOGIC ---
    if (graphics.status === 'fulfilled' && graphics.value.status !== 'timed_out') {
      const gpus = graphics.value.controllers || [];
      const main = gpus.find(g => (g.vram || 0) > 1024) || gpus[0];
      if (main) {
        info.gpu.model = main.model;
        info.gpu.vramGb = Math.round((main.vram || 0) / 1024 * 10) / 10;
        info.gpu.totalVramGb = Math.round(gpus.reduce((s, g) => s + (g.vram || 0), 0) / 1024 * 10) / 10;
        info.gpu.gpuCount = gpus.length;
      }
    }
    if (info.gpu.model === 'Detecting...') {
      const fallbackGpu = await getGpuWmic();
      if (fallbackGpu) {
        info.gpu.model = fallbackGpu.model;
        info.gpu.vramGb = fallbackGpu.vramGb;
      }
    }

    // --- CPU LOGIC ---
    if (cpu.status === 'fulfilled' && cpu.value.status !== 'timed_out') {
      info.cpu.model = cpu.value.brand;
      info.cpu.cores = cpu.value.physicalCores;
      info.cpu.threads = cpu.value.cores;
      info.cpu.speed = cpu.value.speed;
    }
    if (info.cpu.model === 'Detecting...') {
      const fallbackCpu = await getCpuWmic();
      if (fallbackCpu) {
        info.cpu.model = fallbackCpu.brand;
        info.cpu.cores = fallbackCpu.physicalCores;
        info.cpu.threads = fallbackCpu.cores;
      }
    }

    // --- RAM DETAILS ---
    if (memLayout.status === 'fulfilled' && memLayout.value.length > 0 && memLayout.value.status !== 'timed_out') {
      info.ram.type = memLayout.value[0].type || 'DDR5';
      info.ram.speed = memLayout.value[0].clockSpeed;
    }

    // --- STORAGE INVENTORY ---
    if (disk.status === 'fulfilled' && disk.value.length > 0 && disk.value.status !== 'timed_out') {
      const systemDriveName = (blockDevs.status === 'fulfilled' && blockDevs.value.status !== 'timed_out')
        ? (blockDevs.value.find(b => b.mount === 'C:' || b.label?.toLowerCase().includes('system'))?.name)
        : null;

      info.storageInventory = disk.value.map(d => ({
        name: d.name || d.device,
        type: d.type || 'Disk',
        sizeGb: Math.round(d.size / (1024 ** 3)),
        vendor: d.vendor || 'Unknown',
        isSystemDrive: systemDriveName ? (d.name.includes(systemDriveName) || d.device.includes(systemDriveName)) : false
      }));
      info.storage.name = info.storageInventory[0]?.name || 'Disk';
      info.storage.type = info.storageInventory[0]?.type || 'SSD';
    }

    // --- CONTROLLER LOGIC (TRUTH MODE) ---
    const wmicDevices = await getUsbWmic();
    const combined = [
      ...(usbRaw.status === 'fulfilled' && usbRaw.value.status !== 'timed_out' ? usbRaw.value : []),
      ...(controllersRaw.status === 'fulfilled' && controllersRaw.value.status !== 'timed_out' ? controllersRaw.value : []),
      ...wmicDevices
    ];

    const MozaSDKData = mozaProfile.status === 'fulfilled' ? mozaProfile.value : null;

    const detectedGear = combined
      .map(d => {
        const vid = d.vendorId || String(d.id || '').split(':')[0] || '';
        const pid = d.productId || String(d.id || '').split(':')[1] || '';

        // 1. Layer 2: Moza SDK Integration
        if (vid.toUpperCase() === '346E' && MozaSDKData) {
          // Identifier for Moza Wheelbases
          if (pid.toUpperCase() === '0001' || pid.toUpperCase() === '0000' || pid.toUpperCase() === '0005') {
            if (MozaSDKData.wheelbase) {
              return {
                ...MozaSDKData.wheelbase,
                id: `${vid}:${pid}`,
                type: 'wheel',
                source: 'VENDOR_SDK',
                registryMatched: true
              };
            }
          }
          // Identifier for Moza Pedals
          if (pid.toUpperCase() === '0004' || pid.toUpperCase() === '0002') {
            if (MozaSDKData.pedals) {
              return {
                ...MozaSDKData.pedals,
                id: `${vid}:${pid}`,
                type: 'pedals',
                source: 'VENDOR_SDK',
                registryMatched: true
              };
            }
          }
        }

        // 2. Layer 1: Device Registry (VID:PID)
        const registryMatch = matchDevice(vid, pid);
        if (registryMatch) {
          return {
            name: registryMatch.model,
            manufacturer: registryMatch.vendor,
            id: `${vid}:${pid}`,
            type: registryMatch.type,
            tier: registryMatch.tier,
            registryMatched: true,
            source: 'OS_REGISTRY'
          };
        }

        // 3. Layer 0: Generic HID Strings
        const rawString = `${d.name} ${d.manufacturer} ${d.vendor} ${d.device} ${d.model} ${d.id}`.toLowerCase();
        const gearKeywords = ['wheel', 'base', 'pedal', 'shifter', 'handbrake', 'racing', 'steering', 'moza', 'fanatec', 'thrustmaster', 'simucube', 'simagic'];
        if (gearKeywords.some(kw => rawString.includes(kw))) {
          return {
            name: d.name || d.device || d.model || 'Racing Device',
            manufacturer: d.manufacturer || d.vendor || 'Unknown',
            id: d.id || `${vid}:${pid}` || 'USB',
            type: 'generic_sim_gear',
            tier: 1,
            registryMatched: false,
            source: 'OS_REGISTRY'
          };
        }
        return null;
      })
      .filter(Boolean);

    const seen = new Set();
    info.controllers.allDevices = detectedGear.filter(d => {
      // Prioritize VENDOR_SDK in de-duplication (Layer 2 > Layer 1)
      const key = `${d.id}-${d.type}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    info.controllers.summary = info.controllers.allDevices.length > 0
      ? info.controllers.allDevices[0].name
      : 'Standard HID';

    return info;

  } catch (err) {
    console.error('[SystemInfo] Sensor Probe Exception:', err);
    return info;
  }
}

async function getLiveMetrics() {
  try {
    const [load, mem, graphics] = await Promise.all([
      withTimeout(si.currentLoad(), 2000),
      withTimeout(si.mem(), 2000),
      withTimeout(si.graphics(), 2000)
    ]);

    const gpuList = (graphics && graphics.controllers) || [];
    const mainGpu = gpuList.find(g => (g.vram || 0) > 1024) || gpuList[0] || {};
    const totalRamGb = Math.round(os.totalmem() / (1024 ** 3));

    return {
      cpuLoad: load && load.currentLoad ? Math.round(load.currentLoad) : 0,
      memUsedGb: mem && mem.active ? Math.round((mem.active / (1024 ** 3)) * 10) / 10 : 0,
      memAvailableGb: mem && mem.available ? Math.round((mem.available / (1024 ** 3)) * 10) / 10 : 0,
      memTotalGb: totalRamGb,
      vramUsedMb: mainGpu.vramUsed || 0,
      vramTotalMb: mainGpu.vram || 0,
      gpuLoad: mainGpu.utilizationGpu || 0,
      moza: pollMozaTelemetry()
    };
  } catch (error) {
    return { cpuLoad: 0, memUsedGb: 0, memTotalGb: Math.round(os.totalmem() / (1024 ** 3)), vramUsedMb: 0, vramTotalMb: 0 };
  }
}

module.exports = {
  getSystemInfo,
  getLiveMetrics
};

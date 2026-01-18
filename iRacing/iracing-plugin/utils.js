// iracing-plugin/utils.js
export const API_VERSION = 1;
export const BACKPRESSURE_MAX = Math.max(128_000, Number(process.env.BACKPRESSURE_MAX || 1_000_000));

export const msg = (type, data) => ({ v: API_VERSION, type, data, ts: Date.now() });

export const safeSend = (ws, str) => {
  if (ws.readyState !== 1 || ws.bufferedAmount > BACKPRESSURE_MAX) return;
  try { ws.send(str); } catch {}
};

export function serializeCarSetup(carSetup) {
    if (!carSetup || typeof carSetup !== 'object') return null;
    let ini = '';

    const createIniSection = (sectionName, sectionData) => {
        if (!sectionData || typeof sectionData !== 'object') return '';
        let sectionContent = `[${sectionName}]\n`;
        let hasContent = false;
        for (const key in sectionData) {
            const value = sectionData[key];
            if (typeof value !== 'object' && value !== null) {
                sectionContent += `${key}=${value}\n`;
                hasContent = true;
            }
        }
        return hasContent ? sectionContent + '\n' : '';
    };

    if (carSetup.Tires) {
        for (const tireKey in carSetup.Tires) {
            ini += createIniSection(`${tireKey}Tire`, carSetup.Tires[tireKey]);
        }
    }
    if (carSetup.Chassis) {
        for (const chassisKey in carSetup.Chassis) {
            ini += createIniSection(chassisKey, carSetup.Chassis[chassisKey]);
        }
    }

    for (const sectionKey in carSetup) {
        if (sectionKey === 'Tires' || sectionKey === 'Chassis' || sectionKey === 'UpdateCount') continue;
        if (typeof carSetup[sectionKey] === 'object') {
             ini += createIniSection(sectionKey, carSetup[sectionKey]);
        }
    }

    return ini ? `<pre>\n${ini.trim()}\n</pre>` : null;
}

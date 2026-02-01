/**
 * parseACCSetupFile.ts
 * Sovereign parser for ACC (.json) setup files.
 */

export type SetupFileParsed = {
    filename: string;
    format: string;
    parsed: any;
    schemaVersion: string;
};

/**
 * Flattens a nested JSON object into a Record<string, any> with " > " separators
 */
function flattenSetup(obj: any, prefix = ''): Record<string, any> {
    let items: Record<string, any> = {};

    for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            const val = obj[key];
            const newKey = prefix ? `${prefix} > ${key}` : key;

            if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
                Object.assign(items, flattenSetup(val, newKey));
            } else if (Array.isArray(val)) {
                // Handle arrays (like dampers or tyre pressures)
                val.forEach((item, index) => {
                    items[`${newKey} [${index}]`] = item;
                });
            } else {
                items[newKey] = val;
            }
        }
    }

    return items;
}

export async function parseACCSetupFile(
    fileContent: string,
    filename: string
): Promise<SetupFileParsed> {
    try {
        const json = JSON.parse(fileContent);
        const flattened = flattenSetup(json);

        return {
            filename,
            format: 'json',
            parsed: flattened,
            schemaVersion: 'acc-v1',
        };
    } catch (e) {
        console.error(`[ACC Parser] Error parsing JSON: ${(e as Error).message}`);
        return {
            filename,
            format: 'error',
            parsed: {},
            schemaVersion: 'error',
        };
    }
}

export default parseACCSetupFile;

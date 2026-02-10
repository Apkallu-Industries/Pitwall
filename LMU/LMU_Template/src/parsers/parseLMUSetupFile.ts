/**
 * parseLMUSetupFile.ts
 * Sovereign parser for LMU (.svm) setup files.
 */

export type SetupFileParsed = {
    filename: string;
    format: string;
    parsed: any;
    schemaVersion: string;
};

export async function parseLMUSetupFile(
    fileContent: string,
    filename: string
): Promise<SetupFileParsed> {
    const isSvm = filename.toLowerCase().endsWith('.svm');

    // Basic INI/SVM parser for LMU/rFactor2
    const items: Record<string, any> = {};
    let currentSection = '';
    const lines = fileContent.split(/\r?\n/);

    lines.forEach(line => {
        line = line.trim();
        if (!line || line.startsWith('//') || line.startsWith(';')) return;

        if (line.startsWith('[') && line.endsWith(']')) {
            currentSection = line.slice(1, -1);
            return;
        }

        const idx = line.indexOf('=');
        if (idx !== -1) {
            const key = line.slice(0, idx).trim();
            let val = line.slice(idx + 1).trim();

            // Remove trailing comments
            val = val.split('//')[0].split(';')[0].trim();

            const fullKey = currentSection ? `${currentSection} > ${key}` : key;
            const numericVal = Number(val);
            items[fullKey] = isNaN(numericVal) || val === '' ? val : numericVal;
        }
    });

    return {
        filename,
        format: isSvm ? 'svm' : 'unknown',
        parsed: items,
        schemaVersion: 'lmu-v1',
    };
}

export default parseLMUSetupFile;

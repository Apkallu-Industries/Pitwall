import { describe, it, expect, vi } from 'vitest';
import { aiOrchestrator, AnalyzeRequest } from '../src/lib/aiOrchestrator';
import { parseACCSetupFile } from '../ACC/ACC_Template/src/parsers/parseACCSetupFile';
import { mapACCPhaserToPhase } from '../ACC/ACC_Template/src/phasing/ACCPhaserToPhase';
import fs from 'fs';
import path from 'path';

describe('ACC Sovereign Island Integration', () => {
    it('should correctly analyze an ACC setup file for a mid-corner push', async () => {
        // 1. Load the raw ACC setup file
        const setupPath = path.join(__dirname, '../ACC/setups/native/spa-porsche-baseline.json');
        const setupContent = fs.readFileSync(setupPath, 'utf-8');

        // 2. Parse it using the ACC parser
        const parsedSetup = await parseACCSetupFile(setupContent, 'spa-porsche-baseline.json');

        expect(parsedSetup.schemaVersion).toBe('acc-v1');
        expect(parsedSetup.parsed['carName']).toBe('porsche_992_gt3_r');

        // 3. Define the problem: Mid-corner Push (Understeer) at Apex
        const request: AnalyzeRequest = {
            setupFile: parsedSetup,
            problemSelection: {
                issueType: 'Mid-corner push',
                severity: 'Moderate',
                phase: 'Mid-corner (apex)', // Canonical phase
                throttleState: 'Partial throttle'
            },
            mode: 'deterministic',
            phaserToPhase: mapACCPhaserToPhase,
            userContext: {
                carModel: 'porsche_992_gt3_r'
            }
        };

        // 4. Run analysis
        const result = await aiOrchestrator.analyze(request);

        // 5. Assertions
        expect(result.suggestions.length).toBeGreaterThan(0);

        // One of the suggestions should be related to Rear ARB or Front ARB for mid-corner push
        const hasArbSuggestion = result.suggestions.some(s =>
            s.parameter.toLowerCase().includes('arb') ||
            s.parameter.toLowerCase().includes('anti-roll')
        );
        expect(hasArbSuggestion).toBe(true);

        console.log('[ACC Test] Suggestions generated:', result.suggestions.map(s => s.parameter));
    });
});

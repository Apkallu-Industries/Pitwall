/**
 * tests/lmu-integration.test.ts
 * Verifies that LMU expert analysis flows correctly through the aiOrchestrator.
 */

import { aiOrchestrator, AnalyzeRequest } from '../src/lib/aiOrchestrator';
import { mapLMUPhaserToPhase } from '../LMU/LMU_Template/src/phasing/LMUPhaserToPhase';

import { describe, it, expect } from 'vitest';

describe('LMU Sovereign Island Integration', () => {
    it('should correctly analyze an LMU setup flow', async () => {
        // ... verify logic ...
        const request: AnalyzeRequest = {
            mode: 'deterministic',
            problemSelection: {
                issueType: 'Understeer',
                severity: 'Moderate',
                phase: 'Corner entry',
                throttleState: 'Off throttle',
            },
            phaserToPhase: mapLMUPhaserToPhase
        };

        const result = await aiOrchestrator.analyze(request);
        expect(result.suggestions.length).toBeGreaterThan(0);
        console.log('LMU Suggestions:', result.suggestions.map(s => s.parameter));
    });
});

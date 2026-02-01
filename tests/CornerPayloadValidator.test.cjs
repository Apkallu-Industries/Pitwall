const { validateCornerPayload } = require('../../shared/services/CornerPayloadValidator.cjs');

describe('CornerPayloadValidator', () => {
  it('should validate a correct payload', () => {
    const payload = {
      sessionId: 'session-123',
      lapNumber: 5,
      corners: [
        {
          id: 'T1-T2',
          name: 'Rettifilo chicane',
          timeMs: 1234.5,
          entrySpeed: 150,
          apexSpeed: 100,
          exitSpeed: 120,
          score: 85.2,
          deltaMs: -12.5,
          brakingStartPct: 0.99,
          throttleOnPct: 0.02,
        },
      ],
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.version).toBe('1.0.0');
  });

  it('should reject payload without sessionId', () => {
    const payload = {
      lapNumber: 5,
      corners: [],
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('sessionId must be a non-empty string');
  });

  it('should reject payload without lapNumber', () => {
    const payload = {
      sessionId: 'session-123',
      corners: [],
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('lapNumber'))).toBe(true);
  });

  it('should reject payload with non-array corners', () => {
    const payload = {
      sessionId: 'session-123',
      lapNumber: 5,
      corners: 'not-an-array',
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('corners must be an array');
  });

  it('should reject corner with missing required fields', () => {
    const payload = {
      sessionId: 'session-123',
      lapNumber: 5,
      corners: [
        {
          id: 'T1',
          // missing name, timeMs, etc.
        },
      ],
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some(e => e.includes('name'))).toBe(true);
    expect(result.errors.some(e => e.includes('timeMs'))).toBe(true);
  });

  it('should reject corner with invalid score range', () => {
    const payload = {
      sessionId: 'session-123',
      lapNumber: 5,
      corners: [
        {
          id: 'T1',
          name: 'Test',
          timeMs: 100,
          entrySpeed: 100,
          apexSpeed: 80,
          exitSpeed: 90,
          score: 150, // invalid
        },
      ],
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('score must be between 0 and 100'))).toBe(true);
  });

  it('should allow optional fields', () => {
    const payload = {
      sessionId: 'session-123',
      lapNumber: 5,
      corners: [
        {
          id: 'T1',
          name: 'Test',
          timeMs: 100,
          entrySpeed: 100,
          apexSpeed: 80,
          exitSpeed: 90,
          score: 85,
          // deltaMs, brakingStartPct, throttleOnPct omitted
        },
      ],
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(true);
  });

  it('should reject payload with wrong types', () => {
    const payload = {
      sessionId: 123, // should be string
      lapNumber: '5', // should be number
      corners: [
        {
          id: 'T1',
          name: 'Test',
          timeMs: '100', // should be number
          entrySpeed: 100,
          apexSpeed: 80,
          exitSpeed: 90,
          score: 85,
        },
      ],
    };

    const result = validateCornerPayload(payload);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

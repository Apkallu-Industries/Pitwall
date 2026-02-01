const { computeCornerMetrics } = require('../../shared/services/CornerAnalyzer.cjs');

describe('CornerAnalyzer', () => {
  describe('wrap-aware window matching', () => {
    it('should match frames in wrap segment (Rettifilo)', () => {
      const frames = [
        { position: { lapDistPct: 0.99 }, carState: { speedKph: 100 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.995 }, carState: { speedKph: 95 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.002 }, carState: { speedKph: 90 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
        { position: { lapDistPct: 0.04 }, carState: { speedKph: 110 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.048 },
      ];

      const { corners } = computeCornerMetrics(frames, 'monza', {});
      
      const rettifilo = corners.find(c => c.id === 'T1-T2');
      expect(rettifilo).toBeDefined();
      expect(rettifilo.timeMs).toBeGreaterThan(0);
    });

    it('should not match frames outside wrap segment', () => {
      const frames = [
        { position: { lapDistPct: 0.50 }, carState: { speedKph: 100 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.60 }, carState: { speedKph: 95 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
      ];

      const { corners } = computeCornerMetrics(frames, 'monza', {});
      
      const rettifilo = corners.find(c => c.id === 'T1-T2');
      expect(rettifilo).toBeUndefined();
    });
  });

  describe('slicing correctness', () => {
    it('should slice Curva Grande frames correctly', () => {
      const frames = [
        { position: { lapDistPct: 0.05 }, carState: { speedKph: 100 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.08 }, carState: { speedKph: 120 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.11 }, carState: { speedKph: 140 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
        { position: { lapDistPct: 0.14 }, carState: { speedKph: 150 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.048 },
      ];

      const { corners } = computeCornerMetrics(frames, 'monza', {});
      
      const curvaGrande = corners.find(c => c.id === 'T3');
      expect(curvaGrande).toBeDefined();
      expect(curvaGrande.entrySpeed).toBeGreaterThan(0);
      expect(curvaGrande.exitSpeed).toBeGreaterThan(0);
    });

    it('should filter out replay and pit frames', () => {
      const frames = [
        { position: { lapDistPct: 0.08 }, carState: { speedKph: 120 }, flags: { onTrack: true, isReplay: true, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.11 }, carState: { speedKph: 140 }, flags: { onTrack: false, isReplay: false, isInPit: true }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.14 }, carState: { speedKph: 150 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
      ];

      const { corners } = computeCornerMetrics(frames, 'monza', {});
      
      // Should not create corners with insufficient clean frames
      expect(corners.length).toBe(0);
    });
  });

  describe('metric calculations', () => {
    it('should calculate entry/apex/exit speeds correctly', () => {
      const frames = [
        { position: { lapDistPct: 0.22 }, carState: { speedKph: 150, brake: 0, throttle: 0.5 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.24 }, carState: { speedKph: 120, brake: 0.8, throttle: 0 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.26 }, carState: { speedKph: 100, brake: 0.5, throttle: 0 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
        { position: { lapDistPct: 0.28 }, carState: { speedKph: 110, brake: 0, throttle: 0.3 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.048 },
        { position: { lapDistPct: 0.29 }, carState: { speedKph: 130, brake: 0, throttle: 0.8 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.064 },
      ];

      const { corners } = computeCornerMetrics(frames, 'monza', {});
      
      const lesmo1 = corners.find(c => c.id === 'T6');
      expect(lesmo1).toBeDefined();
      expect(lesmo1.entrySpeed).toBeCloseTo(150, 0);
      expect(lesmo1.apexSpeed).toBe(100); // minimum speed
      expect(lesmo1.exitSpeed).toBeCloseTo(130, 0);
    });

    it('should detect braking and throttle points', () => {
      const frames = [
        { position: { lapDistPct: 0.22 }, carState: { speedKph: 150, brake: 0, throttle: 1.0 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.24 }, carState: { speedKph: 120, brake: 0.8, throttle: 0 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.26 }, carState: { speedKph: 100, brake: 0.5, throttle: 0 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
        { position: { lapDistPct: 0.28 }, carState: { speedKph: 110, brake: 0, throttle: 0.3 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.048 },
        { position: { lapDistPct: 0.29 }, carState: { speedKph: 130, brake: 0, throttle: 0.8 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.064 },
      ];

      const { corners } = computeCornerMetrics(frames, 'monza', {});
      
      const lesmo1 = corners.find(c => c.id === 'T6');
      expect(lesmo1).toBeDefined();
      expect(lesmo1.brakingStartPct).toBeCloseTo(0.24, 2);
      expect(lesmo1.throttleOnPct).toBeCloseTo(0.28, 2);
    });

    it('should compute score vs session best', () => {
      const frames = [
        { position: { lapDistPct: 0.22 }, carState: { speedKph: 150 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.24 }, carState: { speedKph: 120 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.26 }, carState: { speedKph: 100 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
        { position: { lapDistPct: 0.28 }, carState: { speedKph: 110 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.048 },
        { position: { lapDistPct: 0.29 }, carState: { speedKph: 130 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.064 },
      ];

      const bests = { 'T6': { timeMs: 80, entrySpeed: 150, exitSpeed: 130, minSpeed: 100 } };
      const { corners } = computeCornerMetrics(frames, 'monza', bests);
      
      const lesmo1 = corners.find(c => c.id === 'T6');
      expect(lesmo1).toBeDefined();
      expect(lesmo1.score).toBeLessThan(100); // slower than best
      expect(lesmo1.deltaMs).toBeGreaterThan(0); // positive delta
    });
  });

  describe('best tracking', () => {
    it('should update bests when lap improves', () => {
      const frames = [
        { position: { lapDistPct: 0.22 }, carState: { speedKph: 150 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.24 }, carState: { speedKph: 120 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.26 }, carState: { speedKph: 100 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
        { position: { lapDistPct: 0.28 }, carState: { speedKph: 110 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.038 },
        { position: { lapDistPct: 0.29 }, carState: { speedKph: 130 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.048 },
      ];

      const bests = { 'T6': { timeMs: 80, entrySpeed: 150, exitSpeed: 130, minSpeed: 100 } };
      const { bests: updatedBests } = computeCornerMetrics(frames, 'monza', bests);
      
      // Should update with faster time (~48ms)
      expect(updatedBests['T6'].timeMs).toBeLessThan(80);
    });

    it('should not update bests when lap is slower', () => {
      const frames = [
        { position: { lapDistPct: 0.22 }, carState: { speedKph: 150 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.0 },
        { position: { lapDistPct: 0.24 }, carState: { speedKph: 120 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.016 },
        { position: { lapDistPct: 0.26 }, carState: { speedKph: 100 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.032 },
        { position: { lapDistPct: 0.28 }, carState: { speedKph: 110 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.100 },
        { position: { lapDistPct: 0.29 }, carState: { speedKph: 130 }, flags: { onTrack: true, isReplay: false, isInPit: false }, timestampSim: 0.200 },
      ];

      const bests = { 'T6': { timeMs: 50, entrySpeed: 150, exitSpeed: 130, minSpeed: 100 } };
      const { bests: updatedBests } = computeCornerMetrics(frames, 'monza', bests);
      
      // Should keep original best
      expect(updatedBests['T6'].timeMs).toBe(50);
    });
  });
});

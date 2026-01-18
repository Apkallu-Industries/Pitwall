
import { useState, useEffect, useRef, useMemo } from "react";
import { LiveTelemetryData, LapRow } from '../types';

// Constants from LapPanel
const SPLITS = 10;
const SPLIT_PCTS = Array.from({ length: SPLITS }, (_, i) => i / SPLITS);
const SECTORS = 3;
const SECTOR_PCTS = [1/3, 2/3, 1];
const MIN_VALID_LAP_MS = 15_000;
const MIN_SPEED_TO_LOG = 1.0;
const LOCAL_KEY = "ddre.lap_panel.reference";

const asBool = (v: any) => v === true || v === 1 || v === "1";
const isFiniteNum = (x: any) => Number.isFinite(x);

function emitRefSet(splitMs: number[]) {
  window.dispatchEvent(new CustomEvent("ddre:ref-set", { detail: { splitMs } }));
}

function emitSplitDelta(splitIndex: number, deltaMs: number) {
  window.dispatchEvent(new CustomEvent("ddre:split", { detail: { splitIndex, deltaMs } }));
}

async function postLapSave(apiUrl: string, trackHash: string | null, row: LapRow) {
  try {
    await fetch(`${apiUrl}/api/lap/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trackHash: trackHash ?? undefined,
        lapNumber: row.lapNumber,
        laptimeMs: Math.round(row.laptimeMs),
        split_ms: row.splitMs.map(x => Math.round(x)),
        deltas_ms: row.deltasMs.map(x => Math.round(x)),
        trace: { split_ms: row.splitMs, deltas_ms: row.deltasMs, sectors_ms: row.sectorMs },
      }),
    });
  } catch {
    // non-fatal for UI
  }
}

export const useLapTracker = (telemetry: LiveTelemetryData | null, trackHash: string | null, apiUrl: string) => {
    // session-side state
    const [outLapNumber, setOutLapNumber] = useState<number | null>(null);
    const [refSplitMs, setRefSplitMs] = useState<number[] | null>(null);
    const [refLapMs, setRefLapMs] = useState<number | null>(null);

    // BEST sectors across the session
    const [bestSectors, setBestSectors] = useState<number[]>(Array(SECTORS).fill(NaN));
    const [bestSectorLap, setBestSectorLap] = useState<number[]>(Array(SECTORS).fill(NaN));

    // current lap timing
    const lapStartRef = useRef<number | null>(null);
    const lastLapRef = useRef<number | null>(null);
    const lastPctRef = useRef<number | null>(null);

    // 10% splits
    const nextSplitIdxRef = useRef(0);
    const splitTimesRef = useRef<number[]>(Array(SPLITS).fill(NaN));

    // 3 sector boundaries
    const nextSectorIdxRef = useRef(0);
    const sectorBoundaryTimesRef = useRef<number[]>([0, NaN, NaN, NaN]);

    const [laps, setLaps] = useState<LapRow[]>([]);

    useEffect(() => {
        try {
            const raw = localStorage.getItem(LOCAL_KEY);
            if (!raw) return;
            const obj = JSON.parse(raw);
            if (obj?.trackHash && obj?.splitMs && obj.trackHash === trackHash) {
                setRefSplitMs(obj.splitMs);
                setRefLapMs(obj.laptimeMs ?? null);
                emitRefSet(obj.splitMs);
            }
        } catch {}
    }, [trackHash]);

    useEffect(() => {
        if (!telemetry) return;

        const lap = Number(telemetry.Lap ?? 0);
        const pct = typeof telemetry.LapDistPct === "number" ? telemetry.LapDistPct : null;
        const speed = Number(telemetry.Speed ?? 0);
        const onPit = asBool(telemetry.OnPitRoad);

        const now = performance.now();

        if (lastLapRef.current == null) {
            lastLapRef.current = lap;
            lastPctRef.current = pct;
            return;
        }

        if (lapStartRef.current == null && pct !== null && speed > MIN_SPEED_TO_LOG && !onPit) {
            lapStartRef.current = now;
            nextSplitIdxRef.current = 0;
            splitTimesRef.current = Array(SPLITS).fill(NaN);
            nextSectorIdxRef.current = 0;
            sectorBoundaryTimesRef.current = [0, NaN, NaN, NaN];
        }

        if (lapStartRef.current != null && pct !== null && speed > 0.1) {
            const nextPct = SPLIT_PCTS[nextSplitIdxRef.current] ?? 1;
            const prevPct = lastPctRef.current ?? pct;

            const progressed = (prevPct <= nextPct && pct >= nextPct) || (prevPct > nextPct && (pct >= nextPct || pct < prevPct));

            if (progressed) {
                const tLap = now - (lapStartRef.current ?? now);
                splitTimesRef.current[nextSplitIdxRef.current] = tLap;
                if (refSplitMs && isFiniteNum(refSplitMs[nextSplitIdxRef.current])) {
                    const delta = tLap - refSplitMs[nextSplitIdxRef.current];
                    emitSplitDelta(nextSplitIdxRef.current, delta);
                }
                nextSplitIdxRef.current = Math.min(nextSplitIdxRef.current + 1, SPLITS);
            }
        }
        
        if (lapStartRef.current != null && pct !== null && speed > 0.1) {
            const prevPct = lastPctRef.current ?? pct;
            const nextBp = SECTOR_PCTS[nextSectorIdxRef.current];
            if (typeof nextBp === "number") {
                const crossed = (prevPct <= nextBp && pct >= nextBp) || (prevPct > nextBp && (pct >= nextBp || pct < prevPct));
                if (crossed) {
                    sectorBoundaryTimesRef.current[nextSectorIdxRef.current + 1] = now - (lapStartRef.current ?? now);
                    nextSectorIdxRef.current = Math.min(nextSectorIdxRef.current + 1, SECTOR_PCTS.length);
                }
            }
        }

        if (lap > (lastLapRef.current ?? lap)) {
            const start = lapStartRef.current;
            const lapMs = start ? (now - start) : NaN;

            if (outLapNumber == null) {
                setOutLapNumber(lastLapRef.current ?? lap - 1);
            } else {
                if (isFinite(lapMs) && lapMs >= MIN_VALID_LAP_MS) {
                    const splits = splitTimesRef.current.map(v => isFinite(v) ? v : lapMs);
                    const b = sectorBoundaryTimesRef.current.slice();
                    b[3] = isFiniteNum(b[3]) ? b[3] : lapMs;
                    const sectorMs = [b[1] - b[0], b[2] - b[1], b[3] - b[2]].map(x => Math.max(0, x));

                    if (!refSplitMs) {
                        setRefSplitMs(splits);
                        setRefLapMs(lapMs);
                        emitRefSet(splits);
                        if (trackHash) {
                            try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ trackHash, splitMs: splits, laptimeMs: lapMs })); } catch {}
                        }
                    }

                    const deltas = (refSplitMs ?? splits).map((ref, i) => splits[i] - ref);
                    const endedLapNumber = lap - 1;
                    const row: LapRow = { lapNumber: endedLapNumber, laptimeMs: lapMs, splitMs: splits, deltasMs: deltas, sectorMs };
                    
                    setLaps(prev => {
                        const next = [row, ...prev];
                        return next.slice(0, 40);
                    });
                    
                    setBestSectors(prev => {
                        const updated = prev.slice();
                        const srcLap = bestSectorLap.slice();
                        for (let i = 0; i < SECTORS; i++) {
                            if (!isFiniteNum(updated[i]) || sectorMs[i] < updated[i]) {
                                updated[i] = sectorMs[i];
                                srcLap[i] = endedLapNumber;
                            }
                        }
                        setBestSectorLap(srcLap);
                        return updated;
                    });
                    
                    void postLapSave(apiUrl, trackHash, row);
                }
            }
            lapStartRef.current = now;
            nextSplitIdxRef.current = 0;
            splitTimesRef.current = Array(SPLITS).fill(NaN);
            nextSectorIdxRef.current = 0;
            sectorBoundaryTimesRef.current = [0, NaN, NaN, NaN];
        }

        lastLapRef.current = lap;
        lastPctRef.current = pct;
    }, [telemetry, outLapNumber, refSplitMs, trackHash, bestSectorLap, apiUrl]);

    const bestLapMs = useMemo(() => {
        return laps.reduce<number | null>((best, r) => {
            if (!isFinite(r.laptimeMs)) return best;
            if (best == null || r.laptimeMs < best) return r.laptimeMs;
            return best;
        }, refLapMs ?? null);
    }, [laps, refLapMs]);

    const predictedBestMs = useMemo(() => {
        if (!bestSectors.every(isFiniteNum)) return null;
        return bestSectors.reduce((a, b) => a + b, 0);
    }, [bestSectors]);

    return { laps, bestLapMs, bestSectors, bestSectorLap, predictedBestMs, refLapMs };
};

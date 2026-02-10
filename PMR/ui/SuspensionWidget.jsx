import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * SuspensionWidget – displays compression and rebound per wheel.
 * Props:
 *   data: telemetry sample object (expects `suspension.compression`, `suspension.rebound`, `time`)
 */
export default function SuspensionWidget({ data }) {
  const chartRef = useRef(null);
  const plotRef = useRef(null);

  // Initialize uPlot with four series (FL, FR, RL, RR) for compression and rebound
  useEffect(() => {
    if (!chartRef.current) return;
    const opts = {
      width: 400,
      height: 200,
      scales: {
        x: { time: true },
        y: { range: [-100, 100] }, // allow negative for rebound
      },
      axes: [
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } },
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } }
      ],
      series: [
        {}, // x placeholder
        { label: 'FL', stroke: '#ff4d4f', width: 2 },
        { label: 'FR', stroke: '#ff7a00', width: 2 },
        { label: 'RL', stroke: '#40a9ff', width: 2 },
        { label: 'RR', stroke: '#7bff00', width: 2 },
      ],
    };
    plotRef.current = new uPlot(opts, [[], [], [], [], [], []], chartRef.current);
    return () => plotRef.current?.destroy();
  }, []);

  // Update chart when new data arrives
  useEffect(() => {
    if (!data || !data.sample || !plotRef.current) return;
    const { suspension } = data.sample;
    const time = data.timestamp;
    const prev = plotRef.current.data;
    const newX = [...prev[0], time];
    const comp = suspension?.compression || {};
    const reb = suspension?.rebound || {};
    const newFL = [...prev[1], (comp.fl ?? 0) - (reb.fl ?? 0)];
    const newFR = [...prev[2], (comp.fr ?? 0) - (reb.fr ?? 0)];
    const newRL = [...prev[3], (comp.rl ?? 0) - (reb.rl ?? 0)];
    const newRR = [...prev[4], (comp.rr ?? 0) - (reb.rr ?? 0)];
    plotRef.current.setData([newX, newFL, newFR, newRL, newRR]);
  }, [data]);

  return (
    <WidgetBase title="Suspension Compression / Rebound">
      <div ref={chartRef} className="uplot" />
    </WidgetBase>
  );
}

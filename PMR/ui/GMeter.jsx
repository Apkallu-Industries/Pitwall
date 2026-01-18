import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * GMeter – displays lateral and longitudinal G forces over time.
 * Props:
 *   data: telemetry sample object (expects `lateralG`, `longitudinalG`, `time`)
 */
export default function GMeter({ data }) {
  const chartRef = useRef(null);
  const plotRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current) return;
    const opts = {
      width: 300,
      height: 300,
      scales: {
        x: { range: [0, 2] }, // lateral G range
        y: { range: [-2, 2] }, // longitudinal G range
      },
      axes: [
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } },
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } }
      ],
      series: [
        {}, // placeholder for x (not used)
        { label: 'Lateral G', stroke: '#ff4d4f', width: 2 },
        { label: 'Longitudinal G', stroke: '#40a9ff', width: 2 },
      ],
    };
    plotRef.current = new uPlot(opts, [[], [], []], chartRef.current);
    return () => plotRef.current?.destroy();
  }, []);

  useEffect(() => {
    if (!data || !data.sample || !plotRef.current) return;
    const { gForce } = data.sample;
    const time = data.timestamp;
    const prev = plotRef.current.data;
    const newX = [...prev[0], time];
    const newLat = [...prev[1], gForce?.lat ?? 0];
    const newLong = [...prev[2], gForce?.long ?? 0];
    plotRef.current.setData([newX, newLat, newLong]);
  }, [data]);

  return (
    <WidgetBase title="G‑Meter">
      <div ref={chartRef} className="uplot" />
    </WidgetBase>
  );
}

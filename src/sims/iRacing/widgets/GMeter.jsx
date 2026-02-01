import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * GMeter – iRacing implementation using unified gForce data.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 */
export default function GMeter({ frame }) {
  const chartRef = useRef(null);
  const plotRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current) return;
    const opts = {
      width: 300,
      height: 300,
      scales: {
        x: { range: [-2, 2] },
        y: { range: [-2, 2] },
      },
      axes: [
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } },
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } }
      ],
      series: [
        {},
        { label: 'Lateral G', stroke: '#3b82f6', width: 2 },
        { label: 'Longitudinal G', stroke: '#06b6d4', width: 2 },
      ],
    };
    plotRef.current = new uPlot(opts, [[], [], []], chartRef.current);
    return () => plotRef.current?.destroy();
  }, []);

  useEffect(() => {
    // Sacred Stream: Flat access - latAccel/longAccel when available
    if (!frame || !plotRef.current) return;
    const latG = frame.latAccel || 0;
    const longG = frame.longAccel || 0;
    const prev = plotRef.current.data;

    // Limits history
    const historyLimit = 100;
    const shift = prev[0].length > historyLimit;

    const newX = shift ? [...prev[0].slice(1), latG] : [...prev[0], latG];
    const newLat = shift ? [...prev[1].slice(1), latG] : [...prev[1], latG];
    const newLong = shift ? [...prev[2].slice(1), longG] : [...prev[2], longG];

    plotRef.current.setData([newX, newLat, newLong]);
  }, [frame]);

  return (
    <WidgetBase title="G‑Meter">
      <div ref={chartRef} className="uplot" />
    </WidgetBase>
  );
}

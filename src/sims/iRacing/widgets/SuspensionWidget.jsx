import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * SuspensionWidget – iRacing implementation.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 * Note: Suspension data not yet in Sacred Stream - stubbed to 0
 */
export default function SuspensionWidget({ frame }) {
  const chartRef = useRef(null);
  const plotRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current) return;
    const opts = {
      width: 400,
      height: 200,
      scales: {
        x: { time: true },
        y: { range: [-50, 50] }, // Adjusted for iRacing shock deflection (mm)
      },
      axes: [
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } },
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } }
      ],
      series: [
        {},
        { label: 'FL', stroke: '#3b82f6', width: 2 },
        { label: 'FR', stroke: '#60a5fa', width: 2 },
        { label: 'RL', stroke: '#93c5fd', width: 2 },
        { label: 'RR', stroke: '#bfdbfe', width: 2 },
      ],
    };
    plotRef.current = new uPlot(opts, [[], [], [], [], []], chartRef.current);
    return () => plotRef.current?.destroy();
  }, []);

  useEffect(() => {
    // Sacred Stream: Flat access - suspension data stubbed until available
    if (!frame || !plotRef.current) return;
    const timestamp = Date.now();
    // Suspension not in Sacred Stream yet - stub values
    const fl = frame.suspFL || 0;
    const fr = frame.suspFR || 0;
    const rl = frame.suspRL || 0;
    const rr = frame.suspRR || 0;
    const prev = plotRef.current.data;

    const historyLimit = 500;
    const shift = prev[0].length > historyLimit;

    const newX = shift ? [...prev[0].slice(1), timestamp / 1000] : [...prev[0], timestamp / 1000];
    const newFL = shift ? [...prev[1].slice(1), fl] : [...prev[1], fl];
    const newFR = shift ? [...prev[2].slice(1), fr] : [...prev[2], fr];
    const newRL = shift ? [...prev[3].slice(1), rl] : [...prev[3], rl];
    const newRR = shift ? [...prev[4].slice(1), rr] : [...prev[4], rr];

    plotRef.current.setData([newX, newFL, newFR, newRL, newRR]);
  }, [frame]);

  return (
    <WidgetBase title="Suspension Travel (mm)">
      <div ref={chartRef} className="uplot" />
    </WidgetBase>
  );
}

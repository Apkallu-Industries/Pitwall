import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * SuspensionWidget – iRacing implementation.
 */
export default function SuspensionWidget({ data }) {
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
    if (!data || !plotRef.current) return;
    const { timestamp, suspension } = data;
    const prev = plotRef.current.data;
    
    const historyLimit = 500;
    const shift = prev[0].length > historyLimit;

    const newX = shift ? [...prev[0].slice(1), timestamp / 1000] : [...prev[0], timestamp / 1000];
    const newFL = shift ? [...prev[1].slice(1), suspension?.fl || 0] : [...prev[1], suspension?.fl || 0];
    const newFR = shift ? [...prev[2].slice(1), suspension?.fr || 0] : [...prev[2], suspension?.fr || 0];
    const newRL = shift ? [...prev[3].slice(1), suspension?.rl || 0] : [...prev[3], suspension?.rl || 0];
    const newRR = shift ? [...prev[4].slice(1), suspension?.rr || 0] : [...prev[4], suspension?.rr || 0];

    plotRef.current.setData([newX, newFL, newFR, newRL, newRR]);
  }, [data]);

  return (
    <WidgetBase title="Suspension Travel (mm)">
      <div ref={chartRef} className="uplot" />
    </WidgetBase>
  );
}

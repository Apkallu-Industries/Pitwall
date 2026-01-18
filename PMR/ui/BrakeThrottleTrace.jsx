import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * BrakeThrottleTrace – line chart showing brake and throttle percentages over time.
 * Props:
 *   data: telemetry sample object (expects `brake`, `throttle`, `time`)
 */
export default function BrakeThrottleTrace({ data }) {
  const chartRef = useRef(null);
  const plotRef = useRef(null);

  // Initialize uPlot on first render
  useEffect(() => {
    if (!chartRef.current) return;
    const opts = {
      width: 400,
      height: 200,
      scales: {
        x: { time: true },
        y: { range: [0, 100] },
      },
      axes: [
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } },
        { stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } }
      ],
      series: [
        {}, // x axis placeholder
        { label: 'Brake', stroke: '#ff4d4f', width: 2 },
        { label: 'Throttle', stroke: '#40a9ff', width: 2 },
      ],
    };
    plotRef.current = new uPlot(opts, [[], [], []], chartRef.current);
    return () => plotRef.current?.destroy();
  }, []);

  // Update chart when new data arrives
  useEffect(() => {
    if (!data || !data.sample || !plotRef.current) return;
    const { brake, throttle } = data.sample;
    const time = data.timestamp;
    // Append new point
    const prev = plotRef.current.data;
    const newX = [...prev[0], time];
    const newBrake = [...prev[1], (brake ?? 0) * 100]; // Scale to %
    const newThrottle = [...prev[2], (throttle ?? 0) * 100]; // Scale to %
    plotRef.current.setData([newX, newBrake, newThrottle]);
  }, [data]);

  return (
    <WidgetBase title="Brake / Throttle Trace">
      <div ref={chartRef} className="uplot" />
    </WidgetBase>
  );
}

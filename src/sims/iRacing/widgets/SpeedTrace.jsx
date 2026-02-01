import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * SpeedTrace – iRacing implementation.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 */
export default function SpeedTrace({ frame }) {
  const chartRef = useRef(null);
  const plotRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current) return;

    const opts = {
      width: 400,
      height: 200,
      scales: {
        x: { time: true },
        y: { range: [0, 400] }
      },
      series: [
        {},
        {
          label: 'Speed (km/h)',
          stroke: '#3b82f6',
          width: 3,
          fill: 'rgba(59, 130, 246, 0.05)'
        }
      ],
      axes: [
        {},
        { label: 'km/h', font: '10px Inter', stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } }
      ]
    };

    plotRef.current = new uPlot(opts, [[], []], chartRef.current);
    return () => plotRef.current?.destroy();
  }, []);

  useEffect(() => {
    // Sacred Stream: Flat access only
    if (!frame || !plotRef.current) return;

    const timestamp = Date.now();
    const speed = frame.speed || 0;
    const prev = plotRef.current.data;

    const historyLimit = 1000;
    const shift = prev[0].length > historyLimit;

    const newX = shift ? [...prev[0].slice(1), timestamp / 1000] : [...prev[0], timestamp / 1000];
    const newSpeed = shift ? [...prev[1].slice(1), speed] : [...prev[1], speed];

    plotRef.current.setData([newX, newSpeed]);
  }, [frame]);

  return (
    <WidgetBase title="Speed Trace">
      <div ref={chartRef} className="uplot-speed" />
    </WidgetBase>
  );
}

import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * SpeedTrace – Simple high-performance speed vs time chart.
 */
export default function SpeedTrace({ data }) {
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
          stroke: '#22d3ee',
          width: 3,
          fill: 'rgba(34, 211, 238, 0.05)'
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
    if (!data || !data.sample || !plotRef.current) return;
    
    const { speed } = data.sample;
    const time = data.timestamp;
    const prev = plotRef.current.data;
    
    const historyLimit = 1000;
    const shift = prev[0].length > historyLimit;
    
    const newX = shift ? [...prev[0].slice(1), time] : [...prev[0], time];
    const newSpeed = shift ? [...prev[1].slice(1), speed || 0] : [...prev[1], speed || 0];
    
    plotRef.current.setData([newX, newSpeed]);
  }, [data]);

  return (
    <WidgetBase title="Speed Trace">
      <div ref={chartRef} className="uplot-speed" />
    </WidgetBase>
  );
}

import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * SteeringWidget – iRacing implementation.
 */
export default function SteeringWidget({ data }) {
  const chartRef = useRef(null);
  const plotRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current) return;
    
    const opts = {
      width: 400,
      height: 200,
      scales: {
        x: { time: true },
        y: { range: [-360, 360], distr: 1 },
        rate: { range: [-720, 720], distr: 1 }
      },
      series: [
        {},
        {
          label: 'Angle (°)',
          stroke: '#3b82f6',
          width: 2,
          scale: 'y'
        },
        {
          label: 'Rate (°/s)',
          stroke: '#60a5fa',
          width: 1,
          scale: 'rate'
        }
      ],
      axes: [
        {},
        { scale: 'y', side: 3, label: 'Angle', stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } },
        { scale: 'rate', side: 1, label: 'Rate', stroke: '#e4e4e7', grid: { stroke: '#3f3f46', width: 1 } }
      ]
    };

    plotRef.current = new uPlot(opts, [[], [], []], chartRef.current);
    return () => plotRef.current?.destroy();
  }, []);

  useEffect(() => {
    if (!data || !plotRef.current) return;
    
    const { timestamp, steering, steeringRate } = data;
    const prev = plotRef.current.data;
    
    const historyLimit = 500;
    const shift = prev[0].length > historyLimit;
    
    const newX = shift ? [...prev[0].slice(1), timestamp / 1000] : [...prev[0], timestamp / 1000];
    const newAngle = shift ? [...prev[1].slice(1), steering || 0] : [...prev[1], steering || 0];
    const newRate = shift ? [...prev[2].slice(1), steeringRate || 0] : [...prev[2], steeringRate || 0];
    
    plotRef.current.setData([newX, newAngle, newRate]);
  }, [data]);

  return (
    <WidgetBase title="Steering Dynamics">
      <div ref={chartRef} className="uplot-steering" />
    </WidgetBase>
  );
}

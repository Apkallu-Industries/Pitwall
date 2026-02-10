import React, { useRef, useEffect } from 'react';
import WidgetBase from './WidgetBase';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/**
 * SteeringWidget – visualizes steering angle and steering rate.
 * Props:
 *   data: telemetry sample object (expects `steeringAngle` and `steeringRate`)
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
        y: { 
          range: [-360, 360],
          distr: 1 
        },
        rate: {
          range: [-720, 720],
          distr: 1
        }
      },
      series: [
        {},
        {
          label: 'Angle (°)',
          stroke: '#ffffff',
          width: 2,
          scale: 'y'
        },
        {
          label: 'Rate (°/s)',
          stroke: '#fbbf24',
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
    if (!data || !data.sample || !plotRef.current) return;
    
    const { steering: steeringAngle, steeringRate } = data.sample;
    const time = data.timestamp;
    const prev = plotRef.current.data;
    
    // Limits history to ~500 points to save memory
    const historyLimit = 500;
    const shift = prev[0].length > historyLimit;
    
    const newX = shift ? [...prev[0].slice(1), time] : [...prev[0], time];
    const newAngle = shift ? [...prev[1].slice(1), steeringAngle || 0] : [...prev[1], steeringAngle || 0];
    const newRate = shift ? [...prev[2].slice(1), steeringRate || 0] : [...prev[2], steeringRate || 0];
    
    plotRef.current.setData([newX, newAngle, newRate]);
  }, [data]);

  return (
    <WidgetBase title="Steering Dynamics">
      <div ref={chartRef} className="uplot-steering" />
    </WidgetBase>
  );
}

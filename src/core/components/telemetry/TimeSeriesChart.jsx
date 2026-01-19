import React, { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { useDriverInputsSeries } from './useDriverInputsSeries';
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';

export function TimeSeriesChart({ gameId, width = 800, height = 300 }) {
  const { activeAdapter } = useAdapterController();
  const activeGame = gameId || activeAdapter?.id?.toLowerCase() || 'iracing';
  const series = useDriverInputsSeries(activeGame);
  
  const containerRef = useRef(null);
  const plotRef = useRef(null);
  const [renderMetrics, setRenderMetrics] = useState({
    updateCount: 0,
    avgRenderTime: 0,
    pointCount: 0,
  });

  // Initialize uPlot chart once
  useEffect(() => {
    if (!containerRef.current) return;
    if (plotRef.current) return;

    const options = {
      width,
      height,
      scales: {
        x: { time: true },
        speed: { auto: true },
        input: { range: [0, 100] },
      },
      axes: [
        {},
        { scale: 'speed', label: 'Speed (km/h)', stroke: 'cyan', grid: { show: true, stroke: '#222' } },
        { scale: 'input', side: 1, label: 'Input (%)', stroke: 'lime', grid: { show: false } },
      ],
      series: [
        {}, // x-axis (time)
        { 
          label: 'Speed', 
          stroke: '#06b6d4', 
          width: 2,
          scale: 'speed',
        },
        { 
          label: 'Throttle', 
          stroke: '#10b981', 
          width: 2,
          scale: 'input',
        },
        { 
          label: 'Brake', 
          stroke: '#ef4444', 
          width: 2,
          scale: 'input',
        },
      ],
      legend: { show: true },
    };

    const initialData = [[], [], [], []];
    plotRef.current = new uPlot(options, initialData, containerRef.current);

    return () => {
      plotRef.current?.destroy();
      plotRef.current = null;
    };
  }, [width, height]);

  // Update chart data when series changes
  useEffect(() => {
    if (!plotRef.current) return;
    if (!series.length) return;

    const startTime = performance.now();
    const xs = series.map(p => p.timestamp / 1000);
    const speed = series.map(p => p.speed);
    const throttle = series.map(p => p.throttle);
    const brake = series.map(p => p.brake);

    plotRef.current.setData([xs, speed, throttle, brake]);
    const renderTime = performance.now() - startTime;

    setRenderMetrics(prev => ({
      updateCount: prev.updateCount + 1,
      avgRenderTime: (prev.avgRenderTime * prev.updateCount + renderTime) / (prev.updateCount + 1),
      pointCount: series.length,
    }));
  }, [series]);

  return (
    <div className="telemetry-chart-container">
       <div className="mb-2 flex justify-between items-center">
        <h3 className="text-sm font-black uppercase tracking-widest text-white/60">Live Input Stream</h3>
        <span className="text-[10px] font-mono text-white/40 uppercase">{activeGame} Workstation</span>
      </div>
      <div ref={containerRef} className="bg-black/20 rounded-lg border border-white/5" />
    </div>
  );
}

export default TimeSeriesChart;

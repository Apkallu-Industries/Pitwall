import React, { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { useGForceSeries } from './useGForceSeries';
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';

export function GGDiagram({ gameId, width = 400, height = 400 }) {
  const { activeAdapter } = useAdapterController();
  const activeGame = gameId || activeAdapter?.id?.toLowerCase() || 'iracing';
  const series = useGForceSeries(activeGame);
  
  const containerRef = useRef(null);
  const plotRef = useRef(null);
  const [renderMetrics, setRenderMetrics] = useState({
    updateCount: 0,
    avgRenderTime: 0,
    pointCount: 0,
    maxG: 0,
  });

  // Initialize uPlot chart once
  useEffect(() => {
    if (!containerRef.current) return;
    if (plotRef.current) return;

    const options = {
      width,
      height,
      scales: {
        x: { 
          range: [-3, 3], // ±3G lateral
        },
        y: { 
          range: [-3, 3], // ±3G longitudinal
        },
      },
      axes: [
        { 
          label: 'Lateral G', 
          stroke: '#666',
          grid: { show: true, stroke: '#333', width: 1 },
        },
        { 
          label: 'Longitudinal G', 
          stroke: '#666',
          side: 3,
          grid: { show: true, stroke: '#333', width: 1 },
        },
      ],
      series: [
        {}, // x-axis (lateral G)
        { 
          label: 'G-Force',
          stroke: 'rgba(6, 182, 212, 0.6)',
          fill: 'rgba(6, 182, 212, 0.1)',
          width: 1,
          points: {
            show: true,
            size: 2,
            stroke: 'rgba(6, 182, 212, 0.8)',
            fill: 'rgba(6, 182, 212, 0.3)',
          },
        },
      ],
      legend: { show: false },
      cursor: { show: true, points: { show: false } },
    };

    const initialData = [[], []];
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
    const lats = series.map(p => p.lat);
    const longs = series.map(p => p.long);

    const maxG = Math.max(
      ...series.map(p => Math.sqrt(p.lat * p.lat + p.long * p.long))
    );

    plotRef.current.setData([lats, longs]);
    const renderTime = performance.now() - startTime;

    setRenderMetrics(prev => ({
      updateCount: prev.updateCount + 1,
      avgRenderTime: (prev.avgRenderTime * prev.updateCount + renderTime) / (prev.updateCount + 1),
      pointCount: series.length,
      maxG: maxG,
    }));
  }, [series]);

  return (
    <div className="gg-diagram-container">
      <div className="mb-2">
        <h3 className="text-lg font-semibold text-white">G-G Diagram</h3>
        <p className="text-xs text-white/70 font-mono uppercase tracking-widest">{activeGame} Traction Circle</p>
      </div>
      
      <div ref={containerRef} className="bg-black/20 rounded-lg border border-white/5" />
      
      <div className="chart-metrics text-[10px] sm:text-xs text-white/60 font-mono mt-2">
        Points: {renderMetrics.pointCount} | Max G: {renderMetrics.maxG.toFixed(2)}
      </div>
    </div>
  );
}

export default GGDiagram;

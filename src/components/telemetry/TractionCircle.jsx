import React, { useRef, useEffect, useState } from 'react';
import { GripEfficiencyAnalyzer } from '@/utils/GripEfficiencyAnalyzer';

export default function TractionCircle({ telemetry, size = 180, className = "" }) {
  const canvasRef = useRef(null);
  const analyzerRef = useRef(new GripEfficiencyAnalyzer());
  const [analysis, setAnalysis] = useState(null);

  useEffect(() => {
    if (!telemetry || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const result = analyzerRef.current.process(telemetry);
    setAnalysis(result);

    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size * 0.4;
    const scale = radius / result.maxG;

    // Clear canvas
    ctx.clearRect(0, 0, size, size);

    // Draw Background Grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    
    // Axes
    ctx.beginPath();
    ctx.moveTo(centerX, 0); ctx.lineTo(centerX, size);
    ctx.moveTo(0, centerY); ctx.lineTo(size, centerY);
    ctx.stroke();

    // Max Grip Circle
    ctx.strokeStyle = result.isOverlimit ? 'rgba(239, 68, 68, 0.5)' : 'rgba(34, 197, 94, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Utilization Circle (Dynamic)
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Tail
    const history = analyzerRef.current.history;
    if (history.length > 1) {
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      
      for (let i = 0; i < history.length - 1; i++) {
        const h1 = history[i];
        const h2 = history[i + 1];
        
        const x1 = centerX + h1.latG * scale;
        const y1 = centerY - h1.longG * scale;
        const x2 = centerX + h2.latG * scale;
        const y2 = centerY - h2.longG * scale;
        
        const alpha = i / history.length;
        ctx.strokeStyle = `rgba(0, 255, 255, ${alpha * 0.5})`;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    // Draw Current G Vector
    const currentX = centerX + telemetry.g.lat * scale;
    const currentY = centerY - telemetry.g.long * scale;

    ctx.fillStyle = result.utilizationColor;
    ctx.shadowBlur = result.utilization > 90 ? 10 : 0;
    ctx.shadowColor = result.utilizationColor;
    ctx.beginPath();
    ctx.arc(currentX, currentY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

  }, [telemetry, size]);

  return (
    <div className={`relative flex flex-col items-center justify-center p-2 bg-black/60 rounded-xl border border-white/10 ${className}`}>
      <canvas 
        ref={canvasRef} 
        width={size} 
        height={size} 
        className="rounded-lg"
      />
      
      {/* HUD Info */}
      <div className="mt-2 w-full flex justify-between text-[10px] uppercase font-bold px-2">
        <div className="flex flex-col">
          <span className="text-white/60">Utilization</span>
          <span style={{ color: analysis?.utilizationColor }}>
            {analysis?.utilization.toFixed(1)}%
          </span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-white/60">Peak G</span>
          <span className="text-cyan-400">{analysis?.maxG.toFixed(2)}G</span>
        </div>
      </div>

      {analysis?.trait && (
        <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/40 rounded text-[9px] text-cyan-400 font-bold uppercase tracking-wider animate-pulse">
          {analysis.trait}
        </div>
      )}
    </div>
  );
}

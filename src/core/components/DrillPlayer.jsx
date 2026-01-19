// src/components/academy/DrillPlayer.jsx
import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@core/components/ui/card';
import { Button } from '@core/components/ui/button';
import { XCircle } from 'lucide-react';

/**
 * Simple drill player UI – in a real app this would embed telemetry, video, etc.
 * For now it just shows the drill title/description and a "Complete" button.
 */
export default function DrillPlayer({ drill, onComplete, onCancel }) {
  const [progress, setProgress] = useState(0);

  // Simulate a progress bar (e.g., 5‑second drill)
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          return 100;
        }
        return p + 20;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <Card className="w-96 bg-white/10 border-white/20">
        <CardContent className="p-4">
          <div className="flex justify-between items-start mb-2">
            <h3 className="text-lg font-medium text-white">{drill.title}</h3>
            <Button variant="ghost" size="icon" onClick={onCancel}>
              <XCircle className="w-5 h-5 text-white/70" />
            </Button>
          </div>
          <p className="text-sm text-white/90 mb-4">{drill.description}</p>
          <div className="w-full bg-white/30 h-2 rounded mb-4">
            <div
              className="bg-emerald-500 h-2 rounded"
              style={{ width: `${progress}%` }}
            />
          </div>
          <Button
            className="w-full bg-emerald-600 hover:bg-emerald-700"
            disabled={progress < 100}
            onClick={onComplete}
          >
            Complete Drill (+{drill.xpReward} XP)
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

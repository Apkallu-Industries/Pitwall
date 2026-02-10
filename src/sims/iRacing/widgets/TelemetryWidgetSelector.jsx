import React, { useState } from 'react';
import { WIDGET_REGISTRY } from './widgetRegistry.cjs';
import WidgetContainer from './WidgetContainer';
import { Button } from "@core/components/ui/button";
import { Plus, X } from "lucide-react";

/**
 * TelemetryWidgetSelector – iRacing implementation.
 * Allows users to toggle specific telemetry widgets in their workspace.
 */
export default function TelemetryWidgetSelector({ data }) {
  const [enabledWidgets, setEnabledWidgets] = useState([
    'rpmGear', 
    'speed', 
    'brakeThrottle',
    'gMeter'
  ]);

  const toggleWidget = (id) => {
    setEnabledWidgets(prev => 
      prev.includes(id) 
        ? prev.filter(w => w !== id)
        : [...prev, id]
    );
  };

  return (
    <div className="space-y-4">
      {/* Selection Control Bar */}
      <div className="flex flex-wrap gap-2 p-2 bg-zinc-900/40 rounded-lg border border-zinc-800/50">
        <span className="text-xs font-medium text-zinc-500 flex items-center px-2 py-1">
          iRACING WIDGETS:
        </span>
        {Object.entries(WIDGET_REGISTRY).map(([id, config]) => {
          const isActive = enabledWidgets.includes(id);
          return (
            <Button
              key={id}
              variant={isActive ? "secondary" : "ghost"}
              size="sm"
              onClick={() => toggleWidget(id)}
              className={`h-7 text-xs gap-1.5 transition-all ${
                isActive 
                  ? 'bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 border border-blue-600/30' 
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50'
              }`}
            >
              {config.label}
              {isActive ? (
                <X className="w-3 h-3 opacity-50" />
              ) : (
                <Plus className="w-3 h-3 opacity-50" />
              )}
            </Button>
          );
        })}
      </div>

      {/* Grid Render */}
      <WidgetContainer 
        enabledWidgetIds={enabledWidgets} 
        telemetrySample={data?.sample || data} 
      />
    </div>
  );
}

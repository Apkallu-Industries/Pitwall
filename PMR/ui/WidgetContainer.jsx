import React from 'react';
import { WIDGET_REGISTRY } from '../ui/widgetRegistry.cjs';
import WidgetBase from './WidgetBase';

/**
 * WidgetContainer – renders a grid of enabled widgets.
 */
export default function WidgetContainer({ enabledWidgetIds, telemetrySample }) {
  if (!enabledWidgetIds || enabledWidgetIds.length === 0) {
    return (
      <div className="h-64 flex flex-col items-center justify-center border border-dashed border-zinc-800 rounded-2xl bg-zinc-900/10">
        <p className="text-white/20 text-sm font-mono uppercase tracking-widest">Workspace Empty</p>
        <p className="text-white/10 text-[10px] mt-2 italic">Select components above to build your dashboard</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {enabledWidgetIds.map((id) => {
        const widgetConfig = WIDGET_REGISTRY[id];
        if (!widgetConfig) return null;
        
        const WidgetComp = widgetConfig.component;
        return (
          <WidgetComp 
            key={id} 
            data={telemetrySample} 
          />
        );
      })}
    </div>
  );
}

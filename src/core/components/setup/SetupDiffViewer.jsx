import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { ArrowRight, Info, TrendingUp, TrendingDown } from 'lucide-react';

/**
 * SetupDiffViewer Component (Cathedral-V1)
 * Renders semantic deltas grouped by subsystem with mechanical impact reasoning.
 */
export default function SetupDiffViewer({ diffReport }) {
  if (!diffReport || !diffReport.grouped || diffReport.grouped.length === 0) {
    return (
      <div className="text-white/60 text-sm italic p-4 text-center border border-dashed border-white/10 rounded-lg">
        No mechanical changes detected between configurations.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {diffReport.grouped.map((group) => (
        <Card key={group.subsystem} className="bg-white/5/40 border-white/10 backdrop-blur-sm overflow-hidden">
          <CardHeader className="py-3 px-4 bg-white/10/20 border-b border-white/10/50">
            <CardTitle className="text-sm font-semibold text-white flex items-center justify-between">
              {group.subsystem}
              <Badge variant="secondary" className="bg-white/10 text-white/80 font-mono text-[10px]">
                {group.items.length} {group.items.length === 1 ? 'change' : 'changes'}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-white/10/50">
              {group.items.map((item, idx) => (
                <div key={`${item.path}-${idx}`} className="p-4 hover:bg-white/10/10 transition-colors">
                  <div className="flex items-start justify-between mb-2">
                    <div className="space-y-1">
                      <span className="text-xs font-mono text-white/60 uppercase tracking-wider block">
                        {item.path.split('.').pop().replace(/([A-Z])/g, ' $1')}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-white">{item.from}</span>
                        <ArrowRight className="w-3 h-3 text-white/40" />
                        <span className="text-sm font-bold text-cyan-400">{item.to}</span>
                      </div>
                    </div>
                    {item.delta !== 0 && (
                      <div className={`flex items-center gap-1 text-xs font-bold ${item.direction === 'increase' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {item.direction === 'increase' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {item.direction === 'increase' ? '+' : ''}{item.delta}{item.unit}
                      </div>
                    )}
                  </div>

                  {item.impacts && item.impacts.length > 0 && (
                    <div className="mt-3 bg-black/40 rounded border border-white/10/50 p-2">
                      <div className="flex items-center gap-2 text-[10px] text-white/60 font-bold uppercase tracking-tighter mb-1">
                        <Info className="w-3 h-3 text-purple-500" />
                        Mechanical Impact
                      </div>
                      <ul className="space-y-1">
                        {item.impacts.map((impact, i) => (
                          <li key={i} className="text-xs text-white/80 leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-purple-600">
                            {impact}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

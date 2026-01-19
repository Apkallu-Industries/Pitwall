import React, { useState } from 'react';
import { X, Info } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";

export default function HandlingIssueButton({ issue, isSelected, onToggle, phaseColor }) {
  const phaseColors = {
    red: 'bg-red-500/20 text-red-400 border-red-500/30',
    orange: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    cyan: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    amber: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    green: 'bg-green-500/20 text-green-400 border-green-500/30',
  };

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onToggle}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all group relative ${
              isSelected
                ? phaseColors[phaseColor]
                : 'bg-white/10 text-white/80 border-white/15 hover:border-white/40'
            }`}
          >
            <Info className={`w-3 h-3 inline mr-1 opacity-0 group-hover:opacity-50 transition-opacity ${
              isSelected ? 'opacity-30' : ''
            }`} />
            {issue.label}
            {isSelected && <X className="w-3 h-3 ml-1.5 inline" />}
          </button>
        </TooltipTrigger>
        <TooltipContent 
          side="top" 
          className="bg-white/5 border-white/15 max-w-xs"
        >
          <p className="text-white text-xs leading-relaxed">
            {issue.tooltip}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
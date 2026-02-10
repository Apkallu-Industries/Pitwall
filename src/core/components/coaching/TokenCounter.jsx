import React from 'react';
import { Card, CardContent } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Zap, DollarSign } from 'lucide-react';

export default function TokenCounter({ sessionTokens = 0 }) {
  // Rough estimates for token costs (adjust based on your LLM provider)
  const COST_PER_1K_TOKENS = 0.002; // $0.002 per 1K tokens (example for GPT-3.5)
  
  const estimatedCost = (sessionTokens / 1000) * COST_PER_1K_TOKENS;

  const llmConfig = localStorage.getItem('llm_config');
  const isCustom = !llmConfig || JSON.parse(llmConfig).provider === 'custom';
  const isLocalLLM = llmConfig && ['ollama', 'lmstudio', 'lemonade'].includes(JSON.parse(llmConfig).provider);

  return (
    <Card className="bg-white/5/95 border-white/10 backdrop-blur shadow-lg">
      <CardContent className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-cyan-400" />
            <span className="text-xs text-white/80">Tokens</span>
          </div>
          <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 font-mono text-xs">
            {sessionTokens.toLocaleString()}
          </Badge>
        </div>
        
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-green-400" />
            <span className="text-xs text-white/80">Est. Cost</span>
          </div>
          <Badge className="bg-green-500/20 text-green-400 border-green-500/30 font-mono text-xs">
            {isLocalLLM ? 'FREE' : `$${estimatedCost.toFixed(4)}`}
          </Badge>
        </div>

        {isCustom && (
          <p className="text-[10px] text-white/40 text-center pt-1 border-t border-white/10">
            Cloud AI (Standard)
          </p>
        )}
        {isLocalLLM && (
          <p className="text-[10px] text-white/40 text-center pt-1 border-t border-white/10">
            Local LLM
          </p>
        )}
      </CardContent>
    </Card>
  );
}
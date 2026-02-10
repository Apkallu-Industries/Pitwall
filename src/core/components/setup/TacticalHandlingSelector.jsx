import React, { useState } from 'react';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@core/components/ui/select";
import { SearchableSelect } from "@core/components/ui/searchable-select";
import { Button } from "@core/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { 
  Plus, 
  Trash2, 
  Zap, 
  Activity, 
  Gauge, 
  AlertCircle,
  CornerUpRight,
  ArrowRight,
  Target
} from 'lucide-react';
import { HANDLING_ISSUES_LIST, HANDLING_PHASES } from './IssueDefinitions';

// Custom Definitions for the simplified view
const CONDITIONS = [
  { id: 'straight', label: 'Straight Line', icon: ArrowRight },
  { id: 'entry', label: 'Corner Entry', icon: CornerUpRight },
  { id: 'mid_corner', label: 'Mid Corner', icon: Target },
  { id: 'exit', label: 'Corner Exit', icon: Zap },
  { id: 'braking', label: 'Braking Zone', icon: Activity },
];

const COCKPIT_INPUTS = [
  { id: 'braking', label: 'Braking (Decel)', color: 'text-rose-400' },
  { id: 'coasting', label: 'Coasting (Updates)', color: 'text-cyan-400' },
  { id: 'slight_throttle', label: 'Slight Throttle (Maintenance)', color: 'text-emerald-400' },
  { id: 'half_throttle', label: '50% Throttle (Aggressive)', color: 'text-amber-400' },
  { id: 'full_throttle', label: 'Full Throttle (Max Load)', color: 'text-red-500' },
];

// Simplified Issue List based on user request + mapping to system IDs
const SIMPLIFIED_ISSUES = [
  { id: 'understeer', label: 'Understeer (Pushing)' },
  { id: 'oversteer', label: 'Oversteer (Loose)' },
  { id: 'snap_oversteer', label: 'Snap / Sudden Rotation' },
  { id: 'plowing', label: 'Plowing (Heavy Understeer)', systemId: 'understeer' }, // Map to understeer
  { id: 'sliding', label: 'Sliding (4-Wheel Drift)', systemId: 'loose_rear' }, // Map to loose_rear
  { id: 'over_rotating', label: 'Over-Rotating', systemId: 'oversteer' }, // Map to oversteer
  { id: 'wandering', label: 'Wandering / Unstable' },
  { id: 'bouncing', label: 'Bouncing / Skipping', systemId: 'bottoming_out' },
  { id: 'locking', label: 'Locking Up', systemId: 'instability_braking' },
];

export default function TacticalHandlingSelector({ selectedIssues = [], onIssuesChange }) {
  // State for the three dropdowns
  const [condition, setCondition] = useState('');
  const [issue, setIssue] = useState('');
  const [input, setInput] = useState('');

  const handleAdd = () => {
    if (!condition || !issue || !input) return;

    // Find full objects for display/logic
    const issueObj = SIMPLIFIED_ISSUES.find(i => i.id === issue);
    const systemId = issueObj?.systemId || issueObj?.id || issue;

    const newReport = {
      uid: Date.now(), // Unique ID for UI list
      condition,
      issue: systemId,
      issueLabel: issueObj?.label || issue,
      input,
      // Map to legacy structure for compatibility
      id: systemId, 
      phases: [condition] 
    };

    // Append to list (allow multiples, but maybe filter dupes in parent if needed)
    onIssuesChange([...selectedIssues, newReport]);

    // Reset fields for quick entry of next item
    setIssue('');
    setInput('');
    // Keep condition - user likely entering multiple issues for same corner phase
  };

  const handleRemove = (uid) => {
    onIssuesChange(selectedIssues.filter(i => i.uid !== uid));
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-rose-500" />
            Tactical Handling Report
          </CardTitle>
        </div>
        <p className="text-white/60 text-sm mt-1">
          Rapidly report issues using the 3-point tactical system.
        </p>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* The 3 Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white/10/20 p-4 rounded-xl border border-white/10/50">
          
          {/* 1. Condition */}
          <div className="md:col-span-3 space-y-2">
            <label className="text-xs font-semibold text-white/80 uppercase tracking-wider">1. Condition</label>
            <SearchableSelect
              items={CONDITIONS}
              value={condition}
              onValueChange={setCondition}
              placeholder="Where?"
              triggerClassName="h-11 bg-white/5"
            />
          </div>

          {/* 2. Issue */}
          <div className="md:col-span-4 space-y-2">
            <label className="text-xs font-semibold text-white/80 uppercase tracking-wider">2. Issue</label>
            <SearchableSelect
              items={SIMPLIFIED_ISSUES}
              value={issue}
              onValueChange={setIssue}
              placeholder="What's happening?"
              triggerClassName="h-11 bg-white/5"
            />
          </div>

          {/* 3. Input */}
          <div className="md:col-span-3 space-y-2">
            <label className="text-xs font-semibold text-white/80 uppercase tracking-wider">3. Cockpit Input</label>
            <SearchableSelect
              items={COCKPIT_INPUTS}
              value={input}
              onValueChange={setInput}
              placeholder="Pedal State?"
              triggerClassName="h-11 bg-white/5"
            />
          </div>

          {/* Add Button */}
          <div className="md:col-span-2">
            <Button 
              onClick={handleAdd}
              disabled={!condition || !issue || !input}
              className="w-full h-11 bg-gradient-to-r from-rose-600 to-purple-600 hover:from-rose-500 hover:to-purple-500 text-white font-medium shadow-lg shadow-purple-900/20"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add
            </Button>
          </div>
        </div>

        {/* Selected Issues List */}
        <div className="space-y-3">
          {selectedIssues.length === 0 ? (
            <div className="text-center py-8 text-white/40 italic border border-dashed border-white/10 rounded-lg">
              No issues reported yet. Select items above to build your report.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {selectedIssues.map((item, idx) => {
                const cond = CONDITIONS.find(c => c.id === item.condition);
                const inp = COCKPIT_INPUTS.find(i => i.id === item.input);
                
                return (
                  <div key={item.uid || idx} className="flex items-center justify-between p-3 bg-white/10/40 border border-white/15/50 rounded-lg group hover:border-white/40 transition-colors">
                    <div className="flex items-center gap-4">
                      {/* Badge for Condition */}
                      <Badge className="bg-white/5 text-white border-white/15 hover:bg-white/5 w-28 justify-center shrink-0">
                        {cond?.icon && <cond.icon className="w-3 h-3 mr-1.5 text-white/60" />}
                        {cond?.label || item.condition}
                      </Badge>

                      {/* Main Issue */}
                      <div className="flex flex-col">
                        <span className="font-semibold text-white text-sm">{item.issueLabel}</span>
                        
                        {/* Input Context */}
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-white/60">Input:</span>
                          <span className={`${inp?.color} font-medium`}>{inp?.label || item.input}</span>
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemove(item.uid)}
                      className="text-white/60 hover:text-rose-400 hover:bg-rose-950/30 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

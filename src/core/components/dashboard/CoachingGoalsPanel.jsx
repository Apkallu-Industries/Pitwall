import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { GraduationCap, X } from 'lucide-react';
import { useContext, useEffect } from 'react';
import { SetupFormContext } from '../setup/SetupForm';

// Coaching goals options - shortened labels for compact view
const COACHING_GOALS = [
  { id: 'lap_time', label: 'Lap Time', shortLabel: '⏱️ Lap Time', icon: '⏱️' },
  { id: 'consistency', label: 'Consistency', shortLabel: '🎯 Consistency', icon: '🎯' },
  { id: 'racecraft', label: 'Racecraft', shortLabel: '🏁 Racecraft', icon: '🏁' },
  { id: 'tire_management', label: 'Tires', shortLabel: '🛞 Tires', icon: '🛞' },
  { id: 'fuel_efficiency', label: 'Fuel', shortLabel: '⛽ Fuel', icon: '⛽' },
  { id: 'wet_weather', label: 'Wet', shortLabel: '🌧️ Wet', icon: '🌧️' },
];

export default function CoachingGoalsPanel({ 
  onGoalsChange,
  compact = false,
  className = ""
}) {
  const formContext = useContext(SetupFormContext);
  const [selectedGoals, setSelectedGoals] = useState([]);

  // Sync with context if available
  useEffect(() => {
    if (formContext?.formData?.coaching_goals) {
      setSelectedGoals(formContext.formData.coaching_goals);
    }
  }, [formContext?.formData?.coaching_goals]);

  const toggleGoal = (goalId) => {
    const newGoals = selectedGoals.includes(goalId)
      ? selectedGoals.filter(g => g !== goalId)
      : [...selectedGoals, goalId];
    setSelectedGoals(newGoals);
    
    // Update context if available
    if (formContext?.setFormData) {
      formContext.setFormData(prev => ({ ...prev, coaching_goals: newGoals }));
    }
    
    onGoalsChange?.(newGoals);
  };

  if (compact) {
    return (
      <Card className={`flex flex-col h-full bg-white/5/50 border border-white/10 backdrop-blur overflow-hidden px-3 py-2 ${className}`}>
        <div className="flex items-center gap-2 h-full">
          <div className="p-1.5 rounded-md bg-cyan-500/20">
            <GraduationCap className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <span className="text-xs text-white/80 whitespace-nowrap">Goals:</span>
          <div className="flex items-center gap-1.5 flex-1">
            {COACHING_GOALS.map((goal) => {
              const isSelected = selectedGoals.includes(goal.id);
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => toggleGoal(goal.id)}
                  className={`flex-1 px-2 py-1 rounded text-[10px] font-medium border whitespace-nowrap transition-all text-center h-full flex items-center justify-center ${
                    isSelected
                      ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
                      : 'bg-white/10 text-white/60 border-white/15 hover:border-white/40 hover:text-white/80'
                  }`}
                >
                  {goal.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className={`bg-white/5/50 border-white/10 backdrop-blur ${className}`}>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-cyan-500" />
          Coaching Goals
        </CardTitle>
        <p className="text-white/60 text-sm mt-1">What do you want to improve?</p>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-1.5">
          {COACHING_GOALS.map((goal) => {
            const isSelected = selectedGoals.includes(goal.id);
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => toggleGoal(goal.id)}
                className={`px-2 py-1 rounded-md text-xs font-medium border transition-all ${
                  isSelected
                    ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
                    : 'bg-white/10 text-white/80 border-white/15 hover:border-white/40'
                }`}
              >
                <span className="mr-1">{goal.icon}</span>
                {goal.label}
                {isSelected && <X className="w-2.5 h-2.5 ml-1 inline" />}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// Export the goals for use in other components
export { COACHING_GOALS };

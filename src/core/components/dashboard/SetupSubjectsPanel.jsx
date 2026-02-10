import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Switch } from "@core/components/ui/switch";
import { Button } from "@core/components/ui/button";
import { Settings2, Shield, Wrench } from 'lucide-react';
import { useContext, useEffect } from 'react';
import { SetupFormContext } from '../setup/SetupForm';
import { useIRacingSession } from '@shared/hooks/useIRacingSession';

import { SETUP_SUBJECTS, getDefaultSubjects } from '@/data/setupSubjects';

export default function SetupSubjectsPanel({ 
  onSubjectsChange,
  compact = false,
  className = ''
}) {
  const formContext = useContext(SetupFormContext);
  const [selectedSubjects, setSelectedSubjects] = useState(getDefaultSubjects);

  // Sync with context if available
  useEffect(() => {
    if (formContext?.formData?.setup_subjects) {
      // Merge defaults with existing to handle new categories/items
      const merged = getDefaultSubjects();
      Object.entries(formContext.formData.setup_subjects).forEach(([cat, items]) => {
        if (merged[cat]) {
          Object.assign(merged[cat], items);
        }
      });
      setSelectedSubjects(merged);
    }
  }, [formContext?.formData?.setup_subjects]);

  // Toggle a single subject
  const toggleSubject = (category, item) => {
    const newSubjects = {
      ...selectedSubjects,
      [category]: {
        ...selectedSubjects[category],
        [item]: !selectedSubjects[category][item]
      }
    };
    setSelectedSubjects(newSubjects);
    
    // Update context
    if (formContext?.setFormData) {
      formContext.setFormData(prev => ({ ...prev, setup_subjects: newSubjects }));
    }
    
    onSubjectsChange?.(newSubjects);
  };

  // Toggle all items in a category
  const toggleCategory = (category) => {
    const items = SETUP_SUBJECTS[category];
    const allEnabled = items.every(item => selectedSubjects[category]?.[item]);
    const newState = !allEnabled;
    
    const newSubjects = {
      ...selectedSubjects,
      [category]: {}
    };
    items.forEach(item => {
      newSubjects[category][item] = newState;
    });
    setSelectedSubjects(newSubjects);

    // Update context
    if (formContext?.setFormData) {
      formContext.setFormData(prev => ({ ...prev, setup_subjects: newSubjects }));
    }

    onSubjectsChange?.(newSubjects);
  };

  // Toggle all subjects
  const toggleAllSubjects = () => {
    const allEnabled = Object.entries(SETUP_SUBJECTS).every(([category, items]) =>
      items.every(item => selectedSubjects[category]?.[item])
    );
    const newState = !allEnabled;
    
    const newSubjects = {};
    Object.entries(SETUP_SUBJECTS).forEach(([category, items]) => {
      newSubjects[category] = {};
      items.forEach(item => {
        newSubjects[category][item] = newState;
      });
    });
    setSelectedSubjects(newSubjects);
    
    // Update context
    if (formContext?.setFormData) {
      formContext.setFormData(prev => ({ ...prev, setup_subjects: newSubjects }));
    }
    
    onSubjectsChange?.(newSubjects);
  };

  // Count enabled subjects
  const getEnabledCount = () => {
    let enabled = 0;
    let total = 0;
    Object.entries(SETUP_SUBJECTS).forEach(([category, items]) => {
      items.forEach(item => {
        total++;
        if (selectedSubjects[category]?.[item]) enabled++;
      });
    });
    return { enabled, total };
  };


  const { enabled, total } = getEnabledCount();

  // iRacing Fixed Setup Auto-Detection
  const iracingSession = useIRacingSession();
  const isFixedSetup = iracingSession?.context?.session?.IsFixedSetup === true;
  
  // Update state when fixed setup is detected
  useEffect(() => {
    if (isFixedSetup) {
      // Logic: If fixed setup is detected, you might want to force enable/disable certain things
      // For now, we just ensure the visual toggle reflects it
      // Additional logic can be added here (e.g., disabling 'Suspension' category)
    }
  }, [isFixedSetup]);

  return (
    <Card className={`bg-white/5/50 border-white/10 backdrop-blur flex flex-col ${className}`}>
      <CardHeader className={`${compact ? 'pb-2 pt-3 px-4' : 'pb-4'}`}>
        <div className="flex items-center justify-between">
          <CardTitle className={`${compact ? 'text-sm' : 'text-lg'} font-medium text-white flex items-center gap-2`}>
            <Settings2 className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} text-orange-500`} />
            Setup Subjects
            <Badge variant="outline" className="ml-2 bg-orange-500/10 text-orange-400 border-orange-500/30 text-xs">
              {enabled}/{total} Active
            </Badge>
          </CardTitle>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleAllSubjects}
            className="text-xs text-orange-400 hover:text-orange-300 hover:bg-orange-500/10"
          >
            {enabled === total ? 'Deselect All' : 'Select All'}
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className={`${compact ? 'px-4 pb-3 pt-0' : ''}`}>
        {/* Categories Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {Object.entries(SETUP_SUBJECTS).map(([category, items]) => (
            <div key={category} className="space-y-2">
              {/* Category Header with Switch */}
              <div className="flex items-center justify-between px-2 py-1 bg-white/10 rounded-lg">
                <span className="text-xs font-semibold text-orange-400">{category}</span>
                <Switch
                  checked={items.every(item => selectedSubjects[category]?.[item])}
                  onCheckedChange={() => toggleCategory(category)}
                  className="data-[state=checked]:bg-orange-500 data-[state=unchecked]:bg-white/40 h-4 w-8"
                />
              </div>

              {/* Items with Switches */}
              <div className="space-y-1 pl-1">
                {items.map(item => (
                  <div key={item} className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] ${selectedSubjects[category]?.[item] ? 'text-white' : 'text-white/60'}`}>
                      {item}
                    </span>
                    <Switch
                      checked={selectedSubjects[category]?.[item] ?? true}
                      onCheckedChange={() => toggleSubject(category, item)}
                      className="data-[state=checked]:bg-orange-500 data-[state=unchecked]:bg-white/40 h-3.5 w-7"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Setup Mode / Fixed Setup Indicator */}
        <div className="mt-6 pt-4 border-t border-white/10">
           <div className="flex items-center justify-between bg-black/30 p-3 rounded-lg border border-white/10/50">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-white flex items-center gap-2">
                   {isFixedSetup ? (
                     <Shield className="w-4 h-4 text-emerald-400" />
                   ) : (
                     <Wrench className="w-4 h-4 text-white/70" />
                   )}
                   Fixed Setup Mode
                </span>
                <span className="text-xs text-white/60">
                  {isFixedSetup 
                    ? "Detected from session. Setup advice limited to adjustments only."
                    : "Open setup session. Full extensive advice enabled."}
                </span>
              </div>
              <Switch
                 checked={isFixedSetup}
                 disabled={isFixedSetup} // Auto-lock if session says so
                 className={`data-[state=checked]:bg-emerald-500 h-5 w-9 ${isFixedSetup ? 'opacity-100' : ''}`}
              />
           </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Export the subjects and helper for use in other components
export { SETUP_SUBJECTS, getDefaultSubjects };

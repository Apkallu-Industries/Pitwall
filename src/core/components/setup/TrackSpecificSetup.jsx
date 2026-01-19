import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Label } from "@core/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { SearchableSelect } from "@core/components/ui/searchable-select";
import { Badge } from "@core/components/ui/badge";
import { Switch } from "@core/components/ui/switch";
import { Loader2, Sparkles, MapPin, Car as CarIcon, Gamepad2, MessageSquare, ChevronDown, ChevronUp, Settings2 } from 'lucide-react';
import { callLLM } from '@/utils/llmClient';
import { toast } from 'sonner';
import SetupAdviceModal from './SetupAdviceModal';
import {
  ACEVO_TRACKS, PMR_TRACKS, LMU_TRACKS, ACC_TRACKS, IRACING_TRACKS,
  ACEVO_ROAD_CARS, ACEVO_RACING_CARS, PMR_CARS, ACC_CARS, LMU_CARS, IRACING_CARS
} from './trackCarData';

import { SETUP_SUBJECTS, getDefaultSubjects } from '@/data/setupSubjects';

export default function TrackSpecificSetup() {
  const [selectedGame, setSelectedGame] = useState('acevo');
  const [selectedTrack, setSelectedTrack] = useState('');
  const [selectedCar, setSelectedCar] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingCoaching, setIsGeneratingCoaching] = useState(false);
  const [recommendation, setRecommendation] = useState(null);
  const [coachingInsight, setCoachingInsight] = useState(null);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showCoachingModal, setShowCoachingModal] = useState(false);
  const [currentSession, setCurrentSession] = useState(null);
  
  // Setup Subjects Filter - allows users to focus AI on specific setup areas
  const [showSubjectsPanel, setShowSubjectsPanel] = useState(false);
  const [selectedSubjects, setSelectedSubjects] = useState(getDefaultSubjects);
  
  // Recently Used functionality
  const [recentSelections, setRecentSelections] = useState({
    track_name: {},
    car_name: {}
  });

  useEffect(() => {
    const saved = localStorage.getItem('recent_selections');
    if (saved) {
      try {
        setRecentSelections(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse recent selections:', e);
      }
    }
  }, []);

  const updateRecent = (field, value, scope = 'default') => {
    setRecentSelections(prev => {
      const next = { ...prev };
      if (field === 'track_name' || field === 'car_name') {
        if (!next[field]) next[field] = {};
        if (!next[field][scope]) next[field][scope] = [];
        const filtered = next[field][scope].filter(v => v !== value);
        next[field][scope] = [value, ...filtered].slice(0, 4);
      } else {
        if (!next[field]) next[field] = [];
        const filtered = next[field].filter(v => v !== value);
        next[field] = [value, ...filtered].slice(0, 4);
      }
      localStorage.setItem('recent_selections', JSON.stringify(next));
      return next;
    });
  };

  const getRecents = (field, scope) => {
    if (field === 'track_name' || field === 'car_name') {
      return recentSelections[field]?.[scope || 'default'] || [];
    }
    return recentSelections[field] || [];
  };

  const filterOutRecents = (items, field, scope) => {
    const recentSet = new Set(getRecents(field, scope));
    return items.filter(item => !recentSet.has(item));
  };

  const renderRecentItems = (field, scope = undefined) => {
    const recents = getRecents(field, scope);
    if (!recents || recents.length === 0) return null;

    return (
      <>
        <div className="px-2 py-1.5 text-[11px] font-semibold text-amber-400">Recently Used</div>
        {recents.map((item, idx) => (
          <SelectItem key={`recent-${field}-${idx}-${item}`} value={item} className="text-white">
            <div className="flex items-center gap-2 w-full min-w-0">
              <span className="truncate">{item}</span>
              <Badge className="shrink-0 ml-auto bg-amber-500/20 text-amber-400 border-amber-500/30 text-[10px] px-2 py-0.5 leading-none">
                Recent
              </Badge>
            </div>
          </SelectItem>
        ))}
        <div className="border-t border-white/15 my-1" />
      </>
    );
  };

  const handleGameChange = (game) => {
    setSelectedGame(game);
    setSelectedTrack('');
    setSelectedCar('');
  };

  const handleTrackChange = (value) => {
    setSelectedTrack(value);
    updateRecent('track_name', value, selectedGame);
  };

  const handleCarChange = (value) => {
    setSelectedCar(value);
    updateRecent('car_name', value, selectedGame);
  };

  const getTracksForGame = () => {
    switch (selectedGame) {
      case 'acevo': return ACEVO_TRACKS;
      case 'pmr': return PMR_TRACKS;
      case 'lmu': return LMU_TRACKS;
      case 'acc': return ACC_TRACKS;
      case 'iracing': return IRACING_TRACKS;
      default: return [];
    }
  };

  const getCarsForGame = () => {
    switch (selectedGame) {
      case 'acevo': return { 'Road Cars': ACEVO_ROAD_CARS, 'Racing Cars': ACEVO_RACING_CARS };
      case 'pmr': return PMR_CARS;
      case 'lmu': return LMU_CARS;
      case 'acc': return ACC_CARS;
      case 'iracing': return IRACING_CARS;
      default: return {};
    }
  };

  // Toggle a single subject item
  const toggleSubject = (category, item) => {
    setSelectedSubjects(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [item]: !prev[category][item]
      }
    }));
  };

  // Toggle all items in a category
  const toggleCategory = (category) => {
    const items = SETUP_SUBJECTS[category];
    const allEnabled = items.every(item => selectedSubjects[category][item]);
    setSelectedSubjects(prev => {
      const newCategoryState = {};
      items.forEach(item => {
        newCategoryState[item] = !allEnabled;
      });
      return { ...prev, [category]: newCategoryState };
    });
  };

  // Toggle all subjects
  const toggleAllSubjects = () => {
    const allEnabled = Object.entries(selectedSubjects).every(([cat, items]) =>
      Object.values(items).every(v => v)
    );
    if (allEnabled) {
      // Disable all
      const newState = {};
      Object.keys(SETUP_SUBJECTS).forEach(cat => {
        newState[cat] = {};
        SETUP_SUBJECTS[cat].forEach(item => {
          newState[cat][item] = false;
        });
      });
      setSelectedSubjects(newState);
    } else {
      // Enable all
      setSelectedSubjects(getDefaultSubjects());
    }
  };

  // Generate filter text for AI prompt based on selected subjects
  const getSubjectFilterText = () => {
    const enabledByCategory = {};
    let anyDisabled = false;
    
    Object.entries(selectedSubjects).forEach(([category, items]) => {
      const enabled = Object.entries(items)
        .filter(([, isEnabled]) => isEnabled)
        .map(([name]) => name);
      
      if (enabled.length < Object.keys(items).length) {
        anyDisabled = true;
      }
      
      if (enabled.length > 0) {
        enabledByCategory[category] = enabled;
      }
    });

    if (!anyDisabled) {
      return ''; // All enabled, no filter needed
    }

    if (Object.keys(enabledByCategory).length === 0) {
      return '\n\n**IMPORTANT:** No specific setup areas were selected. Please provide general high-level setup philosophy only.';
    }

    const lines = Object.entries(enabledByCategory).map(([cat, items]) =>
      `- **${cat}**: ${items.join(', ')}`
    ).join('\n');

    return `\n\n**FOCUS ONLY ON THESE SETUP AREAS:**\n${lines}\n\nDo NOT provide recommendations for setup areas not listed above.`;
  };

  // Count enabled subjects
  const getEnabledCount = () => {
    let count = 0;
    let total = 0;
    Object.entries(selectedSubjects).forEach(([, items]) => {
      Object.values(items).forEach(enabled => {
        total++;
        if (enabled) count++;
      });
    });
    return { count, total };
  };

  const generateRecommendation = async () => {
    if (!selectedTrack || !selectedCar) {
      toast.error('Please select both track and car');
      return;
    }

    setIsGenerating(true);
    
    const prompt = `You are an expert race engineer with deep knowledge of ${selectedGame.toUpperCase()} setups. Provide a comprehensive track-specific baseline setup recommendation.

**Track:** ${selectedTrack}
**Car:** ${selectedCar}
**Simulator:** ${selectedGame.toUpperCase()}

## YOUR TASK:

1. **Track Analysis** - Analyze the track characteristics:
   - Corner types (slow/medium/fast, their count)
   - Straight length and importance
   - Elevation changes
   - Key technical sections
   - Typical weather/temperature

2. **Setup Philosophy** - Explain the ideal approach for this car-track combo:
   - Aero balance (high/medium/low downforce and WHY)
   - Mechanical grip priorities
   - Ride height strategy
   - Differential philosophy for this track
   - Gear ratio strategy

3. **Complete Baseline Setup** - Provide exact values in this JSON format:
\`\`\`json
{
  "suspension": {
    "springs": { "front": "value with unit", "rear": "value" },
    "arbs": { "front": "value", "rear": "value" },
    "rideHeight": { "front": "mm", "rear": "mm" },
    "camber": { "front": "degrees", "rear": "degrees" },
    "toe": { "front": "degrees", "rear": "degrees" }
  },
  "dampers": {
    "bump": { "front": "clicks/value", "rear": "value" },
    "rebound": { "front": "value", "rear": "value" },
    "fastBump": { "front": "value", "rear": "value" },
    "fastRebound": { "front": "value", "rear": "value" }
  },
  "aero": {
    "frontWing": "value/clicks",
    "rearWing": "value/clicks",
    "rideHeight": "mm",
    "rake": "degrees",
    "brakeDucts": { "front": "value", "rear": "value" }
  },
  "differential": {
    "preload": "Nm or value",
    "power": "percentage",
    "coast": "percentage"
  },
  "brakes": {
    "balance": "front %",
    "pressure": "bar/psi",
    "pad": "compound"
  },
  "tires": {
    "pressures": { "fl": "PSI", "fr": "PSI", "rl": "PSI", "rr": "PSI" },
    "compound": "soft|medium|hard"
  },
  "gearing": {
    "final": "ratio",
    "gears": ["1st", "2nd", "3rd", "4th", "5th", "6th"]
  }
}
\`\`\`

4. **Rationale** - For each major setup area, explain:
   - Why this setting is optimal for THIS track
   - What track characteristics influenced the decision
   - Trade-offs being made
   - Expected lap time impact

Use realistic values for ${selectedGame.toUpperCase()} and ${selectedCar}. Be specific and technical.${getSubjectFilterText()}`;

    try {
      const response = await callLLM(prompt);
      
      // Extract JSON configuration
      let config = null;
      const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        try {
          config = JSON.parse(jsonMatch[1]);
        } catch (e) {
          console.error('Failed to parse setup config:', e);
        }
      }

      setRecommendation(response);
      
      // Create session object for modal
      setCurrentSession({
        car_name: selectedCar,
        track_name: selectedTrack,
        game: selectedGame,
        session_type: 'Track-Specific Baseline',
        setup_configurations: config ? [config] : []
      });
      
      setShowSetupModal(true);
      toast.success('Track-specific setup generated!');
    } catch (error) {
      toast.error('Failed to generate recommendation: ' + error.message);
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const generateCoachingInsight = async () => {
    if (!selectedTrack || !selectedCar) {
      toast.error('Please select both track and car');
      return;
    }

    setIsGeneratingCoaching(true);
    
    const prompt = `You are an expert racing coach with deep knowledge of ${selectedGame.toUpperCase()}. Provide comprehensive coaching insights for mastering this car-track combination.

**Track:** ${selectedTrack}
**Car:** ${selectedCar}
**Simulator:** ${selectedGame.toUpperCase()}

## YOUR TASK:

Provide detailed coaching on:

1. **Track Breakdown** - Analyze each key section:
   - Turn-by-turn racing line
   - Braking points and references
   - Apex positioning
   - Throttle application zones
   - Gear selection through corners

2. **Car Handling Characteristics** - For this specific car:
   - Natural balance and tendencies
   - Braking behavior
   - Turn-in characteristics
   - Mid-corner stability
   - Exit traction management
   - Power delivery quirks

3. **Advanced Techniques** - Track-specific skills:
   - Trail braking opportunities
   - Lift-and-coast zones
   - Curb usage strategy
   - Elevation change management
   - Weather/temperature effects

4. **Common Mistakes** - What to avoid:
   - Typical errors drivers make here
   - Car-specific mistakes
   - Time loss areas
   - Crash-prone sections

5. **Lap Time Building** - Progressive improvement:
   - Beginner-level lap structure
   - Intermediate refinements
   - Advanced optimization
   - Theoretical best approaches

6. **Practice Routine** - How to improve:
   - Which sections to practice first
   - Drill exercises for key corners
   - Telemetry metrics to watch
   - Progressive goal times

Be specific to THIS track and THIS car. Provide actionable, detailed coaching that a driver can immediately apply.`;

    try {
      const response = await callLLM(prompt);
      
      setCoachingInsight(response);
      
      // Create session object for modal
      setCurrentSession({
        car_name: selectedCar,
        track_name: selectedTrack,
        game: selectedGame,
        session_type: 'Track Coaching',
        setup_configurations: []
      });
      
      setShowCoachingModal(true);
      toast.success('Coaching insight generated!');
    } catch (error) {
      toast.error('Failed to generate coaching: ' + error.message);
      console.error(error);
    } finally {
      setIsGeneratingCoaching(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Selection Card */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-500" />
            AI Track-Specific Setup Generator
          </CardTitle>
          <p className="text-white/60 text-sm mt-1">Get expert baseline setups tailored to your car-track combination</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Game Selection - First */}
            <div className="space-y-2">
              <Label className="text-white text-sm flex items-center gap-2">
                <Gamepad2 className="w-4 h-4" />
                Game
              </Label>
              <SearchableSelect
                items={[
                  { id: 'acevo', label: 'AC EVO' },
                  { id: 'acc', label: 'ACC' },
                  { id: 'pmr', label: 'PMR' },
                  { id: 'lmu', label: 'LMU' },
                  { id: 'iracing', label: 'iRacing' }
                ].map(g => g.label)}
                value={
                  {
                    acevo: 'AC EVO',
                    acc: 'ACC',
                    pmr: 'PMR',
                    lmu: 'LMU',
                    iracing: 'iRacing'
                  }[selectedGame]
                }
                onValueChange={(val) => {
                  const gameId = {
                    'AC EVO': 'acevo',
                    'ACC': 'acc',
                    'PMR': 'pmr',
                    'LMU': 'lmu',
                    'iRacing': 'iracing'
                  }[val];
                  handleGameChange(gameId);
                }}
                placeholder="Select game..."
              />
            </div>

            {/* Track Selection - Second */}
            <div className="space-y-2">
              <Label className="text-white text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                Track
              </Label>
              <SearchableSelect
                items={getTracksForGame()}
                value={selectedTrack}
                onValueChange={handleTrackChange}
                placeholder="Select track..."
                disabled={!selectedGame}
                recentItems={getRecents('track_name', selectedGame)}
                categoryColorClass={
                  selectedGame === 'acc' || selectedGame === 'acevo' ? 'text-purple-400' :
                  selectedGame === 'pmr' ? 'text-amber-400' :
                  selectedGame === 'lmu' ? 'text-cyan-400' :
                  'text-emerald-400'
                }
              />
            </div>

            {/* Car Selection - Third */}
            <div className="space-y-2">
              <Label className="text-white text-sm flex items-center gap-2">
                <CarIcon className="w-4 h-4" />
                Car
              </Label>
              <SearchableSelect
                items={getCarsForGame()}
                value={selectedCar}
                onValueChange={handleCarChange}
                placeholder="Select car..."
                disabled={!selectedGame}
                recentItems={getRecents('car_name', selectedGame)}
                categoryColorClass={
                  selectedGame === 'acc' || selectedGame === 'acevo' ? 'text-purple-400' :
                  selectedGame === 'pmr' ? 'text-amber-400' :
                  selectedGame === 'lmu' ? 'text-cyan-400' :
                  'text-emerald-400'
                }
              />
            </div>
          </div>

          {/* Setup Subjects Filter Section */}
          <div className="border-t border-white/15/50 pt-4">
            <button
              type="button"
              onClick={() => setShowSubjectsPanel(!showSubjectsPanel)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-white/10 hover:bg-white/10 border border-white/15 rounded-lg transition-colors"
            >
              <div className="flex items-center gap-3">
                <Settings2 className="w-4 h-4 text-orange-400" />
                <span className="text-sm font-medium text-white">Setup Subjects</span>
                <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30 text-[10px]">
                  {getEnabledCount().count}/{getEnabledCount().total} Active
                </Badge>
              </div>
              {showSubjectsPanel ? (
                <ChevronUp className="w-4 h-4 text-white/80" />
              ) : (
                <ChevronDown className="w-4 h-4 text-white/80" />
              )}
            </button>

            {showSubjectsPanel && (
              <div className="mt-3 p-4 bg-white/10/30 border border-white/15/50 rounded-lg">
                {/* Toggle All Button */}
                <div className="flex justify-between items-center mb-4 pb-3 border-b border-white/15/50">
                  <span className="text-xs text-white/60">Select which setup areas the AI should focus on</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={toggleAllSubjects}
                    className="text-xs h-7 px-2 text-orange-400 hover:text-orange-300 hover:bg-orange-500/10"
                  >
                    {Object.entries(selectedSubjects).every(([, items]) => Object.values(items).every(v => v))
                      ? 'Deselect All'
                      : 'Select All'}
                  </Button>
                </div>

                {/* Categories Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                  {Object.entries(SETUP_SUBJECTS).map(([category, items]) => (
                    <div key={category} className="space-y-3">
                      {/* Category Header with Switch */}
                      <div className="flex items-center justify-between px-2 py-1.5 bg-white/10 rounded-lg">
                        <span className="text-xs font-semibold text-orange-400">{category}</span>
                        <Switch
                          checked={items.every(item => selectedSubjects[category]?.[item])}
                          onCheckedChange={() => toggleCategory(category)}
                          className="data-[state=checked]:bg-orange-500 data-[state=unchecked]:bg-white/40 h-4 w-8"
                        />
                      </div>

                      {/* Items with Switches */}
                      <div className="space-y-2 pl-1">
                        {items.map(item => (
                          <div key={item} className="flex items-center justify-between gap-2">
                            <span className={`text-xs ${selectedSubjects[category]?.[item] ? 'text-white' : 'text-white/60'}`}>
                              {item}
                            </span>
                            <Switch
                              checked={selectedSubjects[category]?.[item] ?? true}
                              onCheckedChange={() => toggleSubject(category, item)}
                              className="data-[state=checked]:bg-orange-500 data-[state=unchecked]:bg-white/40 h-4 w-8"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Button
              onClick={generateRecommendation}
              disabled={isGenerating || !selectedTrack || !selectedCar || !selectedGame}
              className="w-full bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 text-white font-semibold py-6"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Analyzing Track & Car...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 mr-2" />
                  Generate Track-Specific Setup
                </>
              )}
            </Button>

            <Button
              onClick={generateCoachingInsight}
              disabled={isGeneratingCoaching || !selectedTrack || !selectedCar || !selectedGame}
              className="w-full bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white font-semibold py-6"
            >
              {isGeneratingCoaching ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Generating Coaching...
                </>
              ) : (
                <>
                  <MessageSquare className="w-5 h-5 mr-2" />
                  Generate Coaching Insight
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Setup Modal */}
      <SetupAdviceModal
        isOpen={showSetupModal}
        onClose={() => setShowSetupModal(false)}
        advice={recommendation}
        coaching={null}
        session={currentSession}
      />

      {/* Coaching Modal */}
      <SetupAdviceModal
        isOpen={showCoachingModal}
        onClose={() => setShowCoachingModal(false)}
        advice={null}
        coaching={coachingInsight}
        session={currentSession}
      />
    </div>
  );
}

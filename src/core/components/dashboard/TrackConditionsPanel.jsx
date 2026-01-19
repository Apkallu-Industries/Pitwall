import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Label } from "@core/components/ui/label";
import { Slider } from "@core/components/ui/slider";
import { Thermometer } from 'lucide-react';
import { useContext, useEffect } from 'react';
import { SetupFormContext } from '../setup/SetupForm';

export default function TrackConditionsPanel({ 
  trackTemp = 30, 
  airTemp = 25, 
  onTrackTempChange,
  onAirTempChange,
  compact = false,
  className = ''
}) {
  const formContext = useContext(SetupFormContext);
  const [localTrackTemp, setLocalTrackTemp] = useState(trackTemp);
  const [localAirTemp, setLocalAirTemp] = useState(airTemp);

  // Sync with context if available
  useEffect(() => {
    if (formContext?.formData) {
      if (formContext.formData.track_temp !== undefined) {
        setLocalTrackTemp(formContext.formData.track_temp);
      }
      if (formContext.formData.air_temp !== undefined) {
        setLocalAirTemp(formContext.formData.air_temp);
      }
    }
  }, [formContext?.formData?.track_temp, formContext?.formData?.air_temp]);

  const handleTrackTempChange = (value) => {
    setLocalTrackTemp(value[0]);
    
    // Update context
    if (formContext?.setFormData) {
      formContext.setFormData(prev => ({ ...prev, track_temp: value[0] }));
    }
    
    onTrackTempChange?.(value[0]);
  };

  const handleAirTempChange = (value) => {
    setLocalAirTemp(value[0]);
    
    // Update context
    if (formContext?.setFormData) {
      formContext.setFormData(prev => ({ ...prev, air_temp: value[0] }));
    }
    
    onAirTempChange?.(value[0]);
  };

  if (compact) {
    return (
      <div className={`grid grid-cols-2 gap-2 w-full ${className}`}>
        {/* Track Temperature Box */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5/50 border border-white/10">
          <div className="p-1.5 rounded-md bg-cyan-500/20">
            <Thermometer className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="flex-1">
            <div className="flex items-baseline justify-between gap-1.5">
              <span className="text-xs text-white/60">Track Temperature</span>
              <span className="text-lg font-bold text-cyan-400">{localTrackTemp}°C</span>
            </div>
            <Slider
              value={[localTrackTemp]}
              onValueChange={handleTrackTempChange}
              min={0}
              max={60}
              step={1}
              className="mt-1 [&_[role=slider]]:bg-cyan-500 [&_[role=slider]]:h-2.5 [&_[role=slider]]:w-2.5"
            />
          </div>
        </div>

        {/* Air Temperature Box */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5/50 border border-white/10">
          <div className="p-1.5 rounded-md bg-green-500/20">
            <Thermometer className="w-3.5 h-3.5 text-green-400" />
          </div>
          <div className="flex-1">
            <div className="flex items-baseline justify-between gap-1.5">
              <span className="text-xs text-white/60">Air Temperature</span>
              <span className="text-lg font-bold text-green-400">{localAirTemp}°C</span>
            </div>
            <Slider
              value={[localAirTemp]}
              onValueChange={handleAirTempChange}
              min={-10}
              max={45}
              step={1}
              className="mt-1 [&_[role=slider]]:bg-green-500 [&_[role=slider]]:h-2.5 [&_[role=slider]]:w-2.5"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card className={`bg-white/5/50 border-white/10 backdrop-blur ${className}`}>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Thermometer className="w-5 h-5 text-cyan-500" />
          Track Conditions
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="flex justify-between">
            <Label className="text-white/80 text-sm">Track Temperature</Label>
            <span className="text-cyan-400 font-mono text-sm">{localTrackTemp}°C</span>
          </div>
          <Slider
            value={[localTrackTemp]}
            onValueChange={handleTrackTempChange}
            min={0}
            max={60}
            step={1}
            className="[&_[role=slider]]:bg-cyan-500"
          />
        </div>
        <div className="space-y-4">
          <div className="flex justify-between">
            <Label className="text-white/80 text-sm">Air Temperature</Label>
            <span className="text-cyan-400 font-mono text-sm">{localAirTemp}°C</span>
          </div>
          <Slider
            value={[localAirTemp]}
            onValueChange={handleAirTempChange}
            min={-10}
            max={45}
            step={1}
            className="[&_[role=slider]]:bg-cyan-500"
          />
        </div>
      </CardContent>
    </Card>
  );
}

import { useState } from 'react';

export const presets: Record<string, string[]> = {
  'Full': ['Engine', 'Driver Input', 'Tires', 'Forces', 'Fuel'],
  'Qualifying': ['Engine', 'Driver Input', 'Tires'],
  'Race': ['Engine', 'Tires', 'Fuel', 'Forces'],
  'Inputs': ['Driver Input', 'Forces'],
};

export const useTelemetryPresets = () => {
  const [activePreset, setActivePreset] = useState('Full');
  const visibleGroups = presets[activePreset] || [];
  return { activePreset, setActivePreset, visibleGroups, presets };
};

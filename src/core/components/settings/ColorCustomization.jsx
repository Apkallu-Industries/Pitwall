import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Label } from "@core/components/ui/label";
import { Input } from "@core/components/ui/input";
import { Badge } from "@core/components/ui/badge";
import { Palette, RotateCcw, Save, Check } from 'lucide-react';
import { toast } from 'sonner';

const DEFAULT_GAME_COLORS = {
  acc: '#a855f7',      // purple
  acevo: '#f43f5e',    // rose
  lmu: '#06b6d4',      // cyan
  pmr: '#f59e0b',      // amber
  iracing: '#10b981',  // emerald
  rennsport: '#22c55e' // green
};

export default function ColorCustomization() {
  const [customColors, setCustomColors] = useState(() => {
    const saved = localStorage.getItem('custom_game_colors');
    return saved ? JSON.parse(saved) : {};
  });

  const [selectedGame, setSelectedGame] = useState('acevo');
  const [hexInput, setHexInput] = useState('');
  const [rgbInput, setRgbInput] = useState({ r: 244, g: 63, b: 94 });

  useEffect(() => {
    const currentColor = customColors[selectedGame] || DEFAULT_GAME_COLORS[selectedGame];
    setHexInput(currentColor);
    const rgb = hexToRgbObj(currentColor);
    setRgbInput(rgb);
    
    // Apply theme immediately when game is selected
    applyTheme(selectedGame, currentColor);
  }, [selectedGame, customColors]);

  const handleColorChange = (game, color) => {
    const newColors = { ...customColors, [game]: color };
    setCustomColors(newColors);
    localStorage.setItem('custom_game_colors', JSON.stringify(newColors));
    
    // Apply theme immediately
    applyTheme(game, color);
    
    // Dispatch event for other components to listen
    window.dispatchEvent(new CustomEvent('gameColorChanged', { detail: { game, color } }));
    
    toast.success(`${game.toUpperCase()} theme updated`);
  };

  const applyTheme = (game, color) => {
    document.documentElement.style.setProperty('--game-color', color);
    document.documentElement.style.setProperty('--game-color-rgb', hexToRgb(color));
  };

  const hexToRgb = (hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '244, 63, 94';
  };

  const hexToRgbObj = (hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 244, g: 63, b: 94 };
  };

  const rgbToHex = (r, g, b) => {
    return '#' + [r, g, b].map(x => {
      const hex = x.toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    }).join('').toUpperCase();
  };

  const resetToDefault = (game) => {
    const newColors = { ...customColors };
    delete newColors[game];
    setCustomColors(newColors);
    localStorage.setItem('custom_game_colors', JSON.stringify(newColors));
    
    const defaultColor = DEFAULT_GAME_COLORS[game];
    setHexInput(defaultColor);
    applyTheme(game, defaultColor);
    toast.success(`${game.toUpperCase()} reset to default`);
  };

  const handleHexInputChange = (value) => {
    setHexInput(value);
    if (/^#[0-9A-F]{6}$/i.test(value)) {
      const rgb = hexToRgbObj(value);
      setRgbInput(rgb);
      handleColorChange(selectedGame, value);
    }
  };

  const handleRgbChange = (channel, value) => {
    const numValue = Math.max(0, Math.min(255, parseInt(value) || 0));
    const newRgb = { ...rgbInput, [channel]: numValue };
    setRgbInput(newRgb);
    const hex = rgbToHex(newRgb.r, newRgb.g, newRgb.b);
    setHexInput(hex);
    handleColorChange(selectedGame, hex);
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Palette className="w-5 h-5 text-purple-500" />
          Game Color Themes
          <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 ml-2">
            Global UI
          </Badge>
        </CardTitle>
        <p className="text-white/60 text-sm mt-1">
          Customize accent colors for each game - applies to all text and UI elements
        </p>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Game Selector */}
        <div className="space-y-2">
          <Label className="text-white/80 text-sm">Select Game</Label>
          <div className="grid grid-cols-3 gap-2">
            {Object.keys(DEFAULT_GAME_COLORS).map(game => {
              const color = customColors[game] || DEFAULT_GAME_COLORS[game];
              return (
                <button
                  key={game}
                  onClick={() => setSelectedGame(game)}
                  className={`px-3 py-2 rounded-lg border transition-all text-sm font-medium ${
                    selectedGame === game
                      ? 'border-white/30 bg-white/10'
                      : 'border-white/15 bg-white/10 hover:border-white/40'
                  }`}
                  style={{ 
                    color: color,
                    borderColor: selectedGame === game ? color : undefined
                  }}
                >
                  {game.toUpperCase()}
                  {customColors[game] && (
                    <Badge 
                      className="ml-1 text-[10px] px-1"
                      style={{ 
                        backgroundColor: `${color}20`,
                        color: color,
                        borderColor: `${color}50`
                      }}
                    >
                      Custom
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Picker */}
        <div className="space-y-4">
          <div className="bg-white/10/30 rounded-lg p-4 space-y-4">
            <div className="space-y-2">
              <Label className="text-white/80 text-sm">HEX Color</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    value={hexInput}
                    onChange={(e) => handleHexInputChange(e.target.value.toUpperCase())}
                    placeholder="#F43F5E"
                    className="bg-white/5 border-white/15 text-white font-mono pr-12"
                  />
                  <div 
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded border-2 border-white/20"
                    style={{ backgroundColor: hexInput }}
                  />
                </div>
                <Button
                  onClick={() => handleColorChange(selectedGame, hexInput)}
                  disabled={!/^#[0-9A-F]{6}$/i.test(hexInput)}
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  <Save className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Native Color Picker */}
            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Visual Color Picker</Label>
              <input
                type="color"
                value={hexInput}
                onChange={(e) => handleHexInputChange(e.target.value.toUpperCase())}
                className="w-full h-16 rounded-lg cursor-pointer bg-white/5 border-2 border-white/15"
                style={{ colorScheme: 'dark' }}
              />
            </div>

            {/* RGB Sliders */}
            <div className="space-y-3">
              <Label className="text-white/80 text-sm">RGB Values</Label>
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="text-red-400 font-mono text-xs w-6">R</span>
                  <input
                    type="range"
                    min="0"
                    max="255"
                    value={rgbInput.r}
                    onChange={(e) => handleRgbChange('r', e.target.value)}
                    className="flex-1 h-2 rounded-lg appearance-none bg-white/30 cursor-pointer"
                    style={{
                      accentColor: `rgb(${rgbInput.r}, 0, 0)`
                    }}
                  />
                  <Input
                    type="number"
                    min="0"
                    max="255"
                    value={rgbInput.r}
                    onChange={(e) => handleRgbChange('r', e.target.value)}
                    className="w-16 h-8 bg-white/5 border-white/15 text-white text-center text-xs"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-green-400 font-mono text-xs w-6">G</span>
                  <input
                    type="range"
                    min="0"
                    max="255"
                    value={rgbInput.g}
                    onChange={(e) => handleRgbChange('g', e.target.value)}
                    className="flex-1 h-2 rounded-lg appearance-none bg-white/30 cursor-pointer"
                    style={{
                      accentColor: `rgb(0, ${rgbInput.g}, 0)`
                    }}
                  />
                  <Input
                    type="number"
                    min="0"
                    max="255"
                    value={rgbInput.g}
                    onChange={(e) => handleRgbChange('g', e.target.value)}
                    className="w-16 h-8 bg-white/5 border-white/15 text-white text-center text-xs"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-blue-400 font-mono text-xs w-6">B</span>
                  <input
                    type="range"
                    min="0"
                    max="255"
                    value={rgbInput.b}
                    onChange={(e) => handleRgbChange('b', e.target.value)}
                    className="flex-1 h-2 rounded-lg appearance-none bg-white/30 cursor-pointer"
                    style={{
                      accentColor: `rgb(0, 0, ${rgbInput.b})`
                    }}
                  />
                  <Input
                    type="number"
                    min="0"
                    max="255"
                    value={rgbInput.b}
                    onChange={(e) => handleRgbChange('b', e.target.value)}
                    className="w-16 h-8 bg-white/5 border-white/15 text-white text-center text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Quick Presets</Label>
              <div className="grid grid-cols-6 gap-2">
                {['#EF4444', '#F59E0B', '#10B981', '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899', '#F43F5E'].map(color => (
                  <button
                    key={color}
                    onClick={() => handleHexInputChange(color)}
                    className="w-full h-10 rounded-lg border-2 border-white/15 hover:border-white/30 transition-colors"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="bg-white/10/30 rounded-lg p-4 space-y-3">
            <Label className="text-white/80 text-sm">Preview</Label>
            <div className="space-y-2">
              <p className="text-white">Normal text stays white</p>
              <p style={{ color: hexInput }} className="font-medium">
                Accent text uses game color
              </p>
              <div className="flex gap-2">
                <Badge style={{ 
                  backgroundColor: `${hexInput}20`,
                  color: hexInput,
                  borderColor: `${hexInput}50`
                }}>
                  Badge Preview
                </Badge>
                <Button 
                  size="sm"
                  style={{ backgroundColor: hexInput }}
                  className="hover:opacity-90"
                >
                  <Check className="w-4 h-4 mr-1" />
                  Button
                </Button>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              onClick={() => resetToDefault(selectedGame)}
              variant="outline"
              className="flex-1"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset to Default
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { 
  Download, 
  Copy, 
  Check,
  ChevronDown,
  ChevronUp,
  Settings,
  Gauge,
  Wrench,
  Cog,
  Flag
} from 'lucide-react';
import { toast } from 'sonner';
import { generateVsetXml, generateVsetFilename, downloadVsetFile, validateVsetXml } from '@/lib/vset-generator';

export default function PMRSetupConfigurator({ configurations, metadata, unitSystem = 'imperial' }) {
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [expandedSections, setExpandedSections] = useState({
    essentials: true,
    tyres: true,
    suspension: true,
    engine: true,
    pit: true
  });

  if (!configurations || configurations.length === 0) {
    return null;
  }

  const currentSetup = configurations[selectedVariant];

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const formatPressure = (val) => {
    if (val === undefined || val === null || val === '') return '—';
    // Handle standardized unit strings (e.g., "22.2 PSI")
    if (typeof val === 'string' && val.toLowerCase().includes('psi')) {
      const num = parseFloat(val);
      if (unitSystem === 'metric') {
        return `${(num / 14.5038).toFixed(2)} bar`;
      }
      return `${num.toFixed(1)} PSI`;
    }
    
    // Fallback parsing
    const num = parseFloat(val.toString().replace(/[^\d.]/g, ''));
    if (isNaN(num)) return val;
    if (unitSystem === 'metric') {
      return `${(num / 14.5038).toFixed(2)} bar`;
    }
    return `${num.toFixed(1)} PSI`;
  };

  const formatUnitValue = (val, targetUnit) => {
    if (val === undefined || val === null || val === '') return '—';
    // If it's already a string with a unit, just clean up spacing
    if (typeof val === 'string' && val.match(/[a-zA-Z]/)) {
      return val.replace(/\s+/g, ' ').trim();
    }
    // Otherwise add the target unit
    return `${val} ${targetUnit}`;
  };

  const handleExportVset = () => {
    try {
      const setupMetadata = {
        carName: metadata?.carName || 'Unknown_Car',
        trackName: metadata?.trackName || 'Unknown_Track',
        variant: currentSetup.variant || currentSetup.name || 'Setup'
      };

      const xml = generateVsetXml(currentSetup, setupMetadata);
      const filename = generateVsetFilename(setupMetadata);

      // Validate before download
      const validation = validateVsetXml(xml);
      if (!validation.valid) {
        toast.error(`Invalid setup file: ${validation.error}`);
        return;
      }

      downloadVsetFile(xml, filename);
      toast.success(`Downloaded ${filename}`);
    } catch (error) {
      toast.error('Failed to export setup: ' + error.message);
      console.error(error);
    }
  };

  const handleExportAll = () => {
    try {
      configurations.forEach((config, idx) => {
        const setupMetadata = {
          carName: metadata?.carName || 'Unknown_Car',
          trackName: metadata?.trackName || 'Unknown_Track',
          variant: config.variant || config.name || `Setup_${idx + 1}`
        };

        const xml = generateVsetXml(config, setupMetadata);
        const filename = generateVsetFilename(setupMetadata);

        // Small delay between downloads to prevent browser blocking
        setTimeout(() => {
          downloadVsetFile(xml, filename);
        }, idx * 100);
      });

      toast.success(`Exported ${configurations.length} setup files`);
    } catch (error) {
      toast.error('Failed to export setups: ' + error.message);
      console.error(error);
    }
  };

  const handleCopyValues = () => {
    const setupText = JSON.stringify(currentSetup, null, 2);
    navigator.clipboard.writeText(setupText);
    toast.success('Setup values copied to clipboard');
  };

  const getVariantColor = (variant) => {
    switch (variant?.toLowerCase()) {
      case 'balanced':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
      case 'stable':
        return 'bg-green-500/20 text-green-300 border-green-500/40';
      case 'aggressive':
        return 'bg-red-500/20 text-red-300 border-red-500/40';
      default:
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    }
  };

  const SectionHeader = ({ icon: Icon, title, section, color = 'rose' }) => (
    <div
      className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/10 rounded-lg transition-colors"
      onClick={() => toggleSection(section)}
    >
      <div className="flex items-center gap-2">
        <Icon className={`w-5 h-5 text-${color}-400`} />
        <h3 className="text-base font-semibold text-white">{title}</h3>
      </div>
      {expandedSections[section] ? (
        <ChevronUp className="w-4 h-4 text-white/80" />
      ) : (
        <ChevronDown className="w-4 h-4 text-white/80" />
      )}
    </div>
  );

  const DataRow = ({ label, value, unit = '' }) => (
    <div className="flex justify-between items-center py-1.5 px-3 hover:bg-white/10/30 rounded">
      <span className="text-sm text-white/80">{label}</span>
      <span className="text-sm text-white font-mono">
        {value !== undefined && value !== null ? `${value}${unit}` : '—'}
      </span>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Variant Selector */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-white">
              {currentSetup.name || `Setup ${selectedVariant + 1}`}
            </CardTitle>
            <div className="flex items-center gap-2">
              {configurations.length > 1 && configurations.map((config, idx) => (
                <Badge
                  key={idx}
                  className={`cursor-pointer capitalize ${
                    idx === selectedVariant
                      ? getVariantColor(config.variant)
                      : 'bg-white/10 text-white/80 border-white/15'
                  }`}
                  onClick={() => setSelectedVariant(idx)}
                >
                  {config.variant || config.name || `Setup ${idx + 1}`}
                </Badge>
              ))}
            </div>
          </div>
          {currentSetup.description && (
            <p className="text-sm text-white/80 mt-2">{currentSetup.description}</p>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Essentials Section */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <SectionHeader icon={Settings} title="Essentials" section="essentials" color="cyan" />
            {expandedSections.essentials && (
              <div className="p-3 space-y-1 bg-white/5/30">
                <DataRow label="Track" value={metadata?.trackName || 'Unknown'} />
                <DataRow label="Car" value={metadata?.carName || 'Unknown'} />
                <DataRow label="Conditions" value={metadata?.conditions || 'Dry'} />
                <DataRow label="Temperature" value={metadata?.temperature} unit="°C" />
              </div>
            )}
          </div>

          {/* Tyres & Chassis Section */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <SectionHeader icon={Gauge} title="Tyres & Chassis" section="tyres" color="amber" />
            {expandedSections.tyres && (
              <div className="p-3 space-y-2 bg-white/5/30">
                {currentSetup.tires?.pressures && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Tire Pressures</div>
                    <div className="grid grid-cols-2 gap-2">
                      <DataRow label="FL" value={formatPressure(currentSetup.tires.pressures.fl)} />
                      <DataRow label="FR" value={formatPressure(currentSetup.tires.pressures.fr)} />
                      <DataRow label="RL" value={formatPressure(currentSetup.tires.pressures.rl)} />
                      <DataRow label="RR" value={formatPressure(currentSetup.tires.pressures.rr)} />
                    </div>
                  </div>
                )}
                {currentSetup.suspension?.camber && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Camber</div>
                    <DataRow label="Front" value={formatUnitValue(currentSetup.suspension.camber.front, 'deg')} />
                    <DataRow label="Rear" value={formatUnitValue(currentSetup.suspension.camber.rear, 'deg')} />
                  </div>
                )}
                {currentSetup.suspension?.toe && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Toe</div>
                    <DataRow label="Front" value={formatUnitValue(currentSetup.suspension.toe.front, 'deg')} />
                    <DataRow label="Rear" value={formatUnitValue(currentSetup.suspension.toe.rear, 'deg')} />
                  </div>
                )}
                {currentSetup.tires?.compound && (
                  <DataRow label="Compound" value={currentSetup.tires.compound} />
                )}
              </div>
            )}
          </div>

          {/* Suspension Section */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <SectionHeader icon={Wrench} title="Suspension" section="suspension" color="green" />
            {expandedSections.suspension && (
              <div className="p-3 space-y-2 bg-white/5/30">
                {currentSetup.suspension?.springs && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Springs</div>
                    <DataRow label="Front" value={formatUnitValue(currentSetup.suspension.springs.front, 'N/mm')} />
                    <DataRow label="Rear" value={formatUnitValue(currentSetup.suspension.springs.rear, 'N/mm')} />
                  </div>
                )}
                {currentSetup.suspension?.arbs && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Anti-Roll Bars</div>
                    <DataRow label="Front" value={formatUnitValue(currentSetup.suspension.arbs.front, 'clicks')} />
                    <DataRow label="Rear" value={formatUnitValue(currentSetup.suspension.arbs.rear, 'clicks')} />
                  </div>
                )}
                {currentSetup.suspension?.rideHeight && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Ride Height</div>
                    <DataRow label="Front" value={formatUnitValue(currentSetup.suspension.rideHeight.front, 'mm')} />
                    <DataRow label="Rear" value={formatUnitValue(currentSetup.suspension.rideHeight.rear, 'mm')} />
                  </div>
                )}
                {currentSetup.dampers && (
                  <div className="text-xs text-white/80 italic mt-2">
                    Damper settings available in detailed view
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Engine & Drivetrain Section */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <SectionHeader icon={Cog} title="Engine & Drivetrain" section="engine" color="purple" />
            {expandedSections.engine && (
              <div className="p-3 space-y-2 bg-white/5/30">
                {currentSetup.differential && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Differential</div>
                    {currentSetup.differential.preload && (
                      <DataRow label="Preload" value={currentSetup.differential.preload} />
                    )}
                    {currentSetup.differential.power && (
                      <DataRow label="Power" value={currentSetup.differential.power} />
                    )}
                    {currentSetup.differential.coast && (
                      <DataRow label="Coast" value={currentSetup.differential.coast} />
                    )}
                  </div>
                )}
                {currentSetup.transmission?.finalDrive && (
                  <DataRow label="Final Drive" value={currentSetup.transmission.finalDrive} />
                )}
                {currentSetup.electronics && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-white mb-1">Electronics</div>
                    {currentSetup.electronics.tc !== undefined && (
                      <DataRow label="Traction Control" value={currentSetup.electronics.tc} />
                    )}
                    {currentSetup.electronics.abs !== undefined && (
                      <DataRow label="ABS" value={currentSetup.electronics.abs} />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Pit Setup Section */}
          <div className="border border-white/10 rounded-lg overflow-hidden">
            <SectionHeader icon={Flag} title="Pit Setup" section="pit" color="rose" />
            {expandedSections.pit && (
              <div className="p-3 space-y-1 bg-white/5/30">
                {currentSetup.brakes?.balance && (
                  <DataRow label="Brake Balance" value={currentSetup.brakes.balance} />
                )}
                {currentSetup.brakes?.pressure && (
                  <DataRow label="Brake Pressure" value={currentSetup.brakes.pressure} />
                )}
                <DataRow label="Fuel Load" value="50.0 L" />
              </div>
            )}
          </div>

          {/* Trade-offs */}
          {currentSetup.tradeoffs && currentSetup.tradeoffs.length > 0 && (
            <div className="border border-amber-500/20 rounded-lg p-3 bg-amber-500/5">
              <div className="text-xs font-semibold text-amber-400 mb-2">Setup Trade-offs</div>
              <ul className="space-y-1">
                {currentSetup.tradeoffs.map((tradeoff, idx) => (
                  <li key={idx} className="text-xs text-white flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span>{tradeoff}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            <Button
              onClick={handleExportVset}
              className="flex-1 bg-rose-600 hover:bg-rose-700 text-white"
            >
              <Download className="w-4 h-4 mr-2" />
              Export .vset
            </Button>
            {configurations.length > 1 && (
              <Button
                onClick={handleExportAll}
                variant="outline"
                className="border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
              >
                Export All ({configurations.length})
              </Button>
            )}
            <Button
              onClick={handleCopyValues}
              variant="outline"
              className="border-white/15 text-white hover:bg-white/10"
            >
              <Copy className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import React, { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@core/components/ui/dialog";
import { Badge } from "@core/components/ui/badge";
import { Input } from "@core/components/ui/input";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { 
  Search, 
  Wrench, 
  Wind, 
  Zap, 
  CircleDot, 
  ChevronRight, 
  ArrowUpRight,
  ShieldAlert,
  Settings2,
  Car
} from 'lucide-react';

const CATEGORY_MAP = {
  Chassis: ['car', 'identification', 'general', 'weight', 'balance'],
  Suspension: ['spring', 'arb', 'anti-roll', 'caster', 'toe', 'alignment'],
  Dampers: ['bump', 'rebound', 'damper', 'shock'],
  Aerodynamics: ['wing', 'splitter', 'diffuser', 'duct', 'height', 'aero'],
  Drivetrain: ['gear', 'diff', 'preload', 'ramp', 'clutch', 'engine', 'ecu'],
  Tires: ['tire', 'tyre', 'pressure', 'compound', 'camber'],
  Electronics: ['tc', 'abs', 'map', 'traction', 'brake', 'bias']
};

export default function SetupViewerModal({ isOpen, onClose, setupData, game }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Helper to categorize items
  const groupedData = useMemo(() => {
    if (!setupData) return {};

    // Extracts flat key-value pairs from potentially nested setup data
    const flattenData = (obj, prefix = '') => {
      let items = {};
      for (const key in obj) {
        if (typeof obj[key] === 'object' && obj[key] !== null) {
          Object.assign(items, flattenData(obj[key], `${prefix}${key} > `));
        } else {
          items[`${prefix}${key}`] = obj[key];
        }
      }
      return items;
    };

    const flat = setupData.structured ? flattenData(setupData.structured) : flattenData(setupData);
    const groups = {
      Chassis: [],
      Suspension: [],
      Dampers: [],
      Aerodynamics: [],
      Drivetrain: [],
      Tires: [],
      Electronics: [],
      Other: []
    };

    Object.entries(flat).forEach(([key, value]) => {
      if (searchQuery && !key.toLowerCase().includes(searchQuery.toLowerCase()) && !String(value).toLowerCase().includes(searchQuery.toLowerCase())) {
        return;
      }

      let assigned = false;
      const lowerKey = key.toLowerCase();

      for (const [cat, keywords] of Object.entries(CATEGORY_MAP)) {
        if (keywords.some(kw => lowerKey.includes(kw))) {
          groups[cat].push({ key, value });
          assigned = true;
          break;
        }
      }

      if (!assigned) {
        groups.Other.push({ key, value });
      }
    });

    return groups;
  }, [setupData, searchQuery]);

  const categories = ['All', ...Object.keys(groupedData).filter(cat => groupedData[cat].length > 0)];

  const getCategoryIcon = (cat) => {
    switch (cat) {
      case 'Suspension': return <Wrench className="w-4 h-4" />;
      case 'Aerodynamics': return <Wind className="w-4 h-4" />;
      case 'Drivetrain': return <Zap className="w-4 h-4" />;
      case 'Tires': return <CircleDot className="w-4 h-4" />;
      case 'Electronics': return <Settings2 className="w-4 h-4" />;
      case 'Chassis': return <Car className="w-4 h-4" />;
      default: return <ChevronRight className="w-4 h-4" />;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] bg-black border-white/10 p-0 overflow-hidden flex flex-col shadow-2xl shadow-rose-500/10">
        <DialogHeader className="p-6 pb-0 border-b border-white/5 bg-gradient-to-b from-rose-500/5 to-transparent">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20">
              <ShieldAlert className="w-6 h-6 text-rose-500" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-orbitron font-bold text-white tracking-wider uppercase">
                Setup Intelligence Report
              </DialogTitle>
              <DialogDescription className="text-white/60 font-medium">
                Cathedral V1: Heuristic Physical Parameter Detection
              </DialogDescription>
            </div>
          </div>

          <div className="flex flex-col gap-4 mt-6 pb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60" />
              <Input
                placeholder="Search parameters or values..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white/5/50 border-white/10 text-white placeholder:text-white/40 focus:ring-rose-500/20"
              />
            </div>
            
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                    activeCategory === cat 
                      ? 'bg-rose-500 text-white border-rose-400 shadow-lg shadow-rose-500/20' 
                      : 'bg-white/5/50 text-white/60 border-white/10 hover:border-white/15 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 p-6 bg-black/50">
          <div className="space-y-8">
            {Object.entries(groupedData).map(([category, items]) => {
              if (items.length === 0) return null;
              if (activeCategory !== 'All' && activeCategory !== category) return null;

              return (
                <div key={category} className="space-y-4 animate-in fade-in slide-in-from-left-2 duration-300">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-rose-400 group-hover:scale-110 transition-transform">
                      {getCategoryIcon(category)}
                    </div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-widest">{category}</h3>
                    <div className="h-px flex-1 bg-gradient-to-r from-zinc-800 to-transparent ml-2" />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-1">
                    {items.map((item, idx) => (
                      <div 
                        key={idx} 
                        className="flex items-center justify-between p-3 rounded-lg bg-white/5/30 border border-white/10/50 hover:border-rose-500/30 hover:bg-white/5/50 transition-all group"
                      >
                        <div className="min-w-0 pr-4">
                          <p className="text-[10px] text-white/60 uppercase tracking-tighter mb-1 font-mono transition-colors group-hover:text-rose-400">
                            {item.key.includes('>') ? item.key.split('>').slice(0, -1).join('>') : 'Primary'}
                          </p>
                          <p className="text-sm text-white font-medium truncate">
                            {item.key.includes('>') ? item.key.split('>').pop() : item.key}
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          <span className="text-sm font-mono font-bold text-white bg-white/10 px-2 py-1 rounded border border-white/15 select-all">
                            {String(item.value)}
                          </span>
                          <ArrowUpRight className="w-3 h-3 text-white/40 group-hover:text-rose-500 transition-colors" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {Object.values(groupedData).every(items => items.length === 0) && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Search className="w-12 h-12 text-white/20 mb-4" />
                <p className="text-white/60 text-lg font-medium">No parameters match your search</p>
                <p className="text-white/30 text-sm mt-1">Try a different keyword or check another category</p>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-white/5 bg-black flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-[10px] px-2">
              GAME: {game?.toUpperCase()}
            </Badge>
            <span className="text-[10px] text-white/40 uppercase font-bold px-2">
              Ready for physics engine consultation
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold transition-all shadow-lg shadow-rose-500/20 active:scale-95"
          >
            Review Complete
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

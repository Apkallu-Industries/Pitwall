import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { Badge } from "@core/components/ui/badge";
import { 
  BookOpen, 
  ArrowUp, 
  ArrowDown, 
  CircleDot,
  Gauge,
  Wind,
  Settings2
} from 'lucide-react';

const SETUP_REFERENCE = {
  suspension: [
    {
      component: 'Front Springs',
      softer: ['More front grip', 'More understeer on exit', 'Better curb compliance'],
      stiffer: ['Less front grip', 'Better turn-in', 'More responsive steering']
    },
    {
      component: 'Rear Springs',
      softer: ['More rear grip', 'Less oversteer', 'Better traction'],
      stiffer: ['Less rear grip', 'Better rotation', 'More responsive rear']
    },
    {
      component: 'Front ARB',
      softer: ['More front grip', 'More understeer', 'Better over bumps'],
      stiffer: ['Less understeer', 'Better turn-in', 'Less body roll']
    },
    {
      component: 'Rear ARB',
      softer: ['More rear grip', 'Less oversteer', 'More stable'],
      stiffer: ['More rotation', 'More oversteer', 'Better direction change']
    },
    {
      component: 'Front Ride Height',
      lower: ['More front downforce', 'Better turn-in', 'Risk of bottoming'],
      higher: ['Less front grip', 'More forgiving', 'Less bottoming']
    },
    {
      component: 'Rear Ride Height',
      lower: ['More rear downforce', 'More stability', 'Risk of bottoming'],
      higher: ['More rotation', 'Less rear grip', 'Less bottoming']
    }
  ],
  dampers: [
    {
      component: 'Front Bump',
      softer: ['Better curb absorption', 'Less responsive', 'More compliant'],
      stiffer: ['Better control', 'Less weight transfer', 'Harsher ride']
    },
    {
      component: 'Front Rebound',
      softer: ['Slower weight transfer back', 'Less grip recovery'],
      stiffer: ['Faster weight transfer', 'More responsive', 'Can cause skip']
    },
    {
      component: 'Rear Bump',
      softer: ['Better traction over bumps', 'More stable braking'],
      stiffer: ['More responsive', 'Better control', 'Can lose traction']
    },
    {
      component: 'Rear Rebound',
      softer: ['Better traction on exit', 'Slower recovery'],
      stiffer: ['Better rotation', 'More snap oversteer risk']
    }
  ],
  aero: [
    {
      component: 'Front Wing',
      increase: ['More front downforce', 'Better turn-in', 'More drag'],
      decrease: ['Less understeer in slow corners', 'Higher top speed', 'Less grip']
    },
    {
      component: 'Rear Wing',
      increase: ['More rear downforce', 'More stability', 'More drag'],
      decrease: ['Higher top speed', 'Less stability', 'More rotation']
    },
    {
      component: 'Brake Duct',
      open: ['Better cooling', 'More brake consistency', 'More drag'],
      closed: ['Less drag', 'Higher temps', 'Better aero efficiency']
    }
  ],
  differential: [
    {
      component: 'Preload',
      increase: ['More stability', 'More predictable', 'Less rotation'],
      decrease: ['More rotation', 'Better turn-in', 'Can be snappy']
    },
    {
      component: 'Power Lock',
      increase: ['More stability on exit', 'Better traction', 'Can cause understeer'],
      decrease: ['More rotation on exit', 'Better direction change', 'Less traction']
    },
    {
      component: 'Coast Lock',
      increase: ['More stable on entry', 'More predictable', 'Can cause understeer'],
      decrease: ['More rotation on entry', 'More agile', 'Can be unstable']
    }
  ]
};

export default function QuickReference() {
  const [activeTab, setActiveTab] = useState('suspension');

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'suspension': return <Settings2 className="w-4 h-4" />;
      case 'dampers': return <Gauge className="w-4 h-4" />;
      case 'aero': return <Wind className="w-4 h-4" />;
      case 'differential': return <CircleDot className="w-4 h-4" />;
      default: return <Settings2 className="w-4 h-4" />;
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-amber-500" />
          Setup Reference Guide
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-white/10 w-full justify-start mb-4 flex-wrap h-auto gap-1 p-1">
            {Object.keys(SETUP_REFERENCE).map((category) => (
              <TabsTrigger 
                key={category} 
                value={category}
                className="data-[state=active]:bg-rose-500/20 data-[state=active]:text-rose-400 capitalize flex items-center gap-1.5"
              >
                {getCategoryIcon(category)}
                {category}
              </TabsTrigger>
            ))}
          </TabsList>

          {Object.entries(SETUP_REFERENCE).map(([category, items]) => (
            <TabsContent key={category} value={category} className="mt-0">
              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div key={idx} className="p-3 bg-white/10/30 rounded-lg border border-white/15/50">
                    <h4 className="text-white font-medium mb-2">{item.component}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Softer/Lower/Decrease */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-cyan-400 text-sm font-medium">
                          <ArrowDown className="w-3.5 h-3.5" />
                          {item.softer ? 'Softer' : item.lower ? 'Lower' : item.decrease ? 'Decrease' : item.open ? 'Open' : 'Less'}
                        </div>
                        <ul className="space-y-1">
                          {(item.softer || item.lower || item.decrease || item.open || []).map((effect, i) => (
                            <li key={i} className="text-white/80 text-sm flex items-start gap-1.5">
                              <span className="text-white/40 mt-1">•</span>
                              {effect}
                            </li>
                          ))}
                        </ul>
                      </div>
                      {/* Stiffer/Higher/Increase */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-amber-400 text-sm font-medium">
                          <ArrowUp className="w-3.5 h-3.5" />
                          {item.stiffer ? 'Stiffer' : item.higher ? 'Higher' : item.increase ? 'Increase' : item.closed ? 'Closed' : 'More'}
                        </div>
                        <ul className="space-y-1">
                          {(item.stiffer || item.higher || item.increase || item.closed || []).map((effect, i) => (
                            <li key={i} className="text-white/80 text-sm flex items-start gap-1.5">
                              <span className="text-white/40 mt-1">•</span>
                              {effect}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
import { 
  Radar, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { TrendingUp, TrendingDown, Brain, Activity } from 'lucide-react';
import { determineArchetype } from '@/utils/archetypeMapping';

export default function DNAChart({ dna, sessions, className, noWrapper = false }) {
  const archetype = determineArchetype(dna);
  const ArchetypeIcon = archetype.icon || Activity;

  const calculateTrend = (key) => {
    if (!sessions || sessions.length < 3) return null;
    
    // Sort sessions by date (newest first)
    const sorted = [...sessions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const recent = sorted.slice(0, 3);
    const older = sorted.slice(3, 8);
    
    if (older.length === 0) return null;

    const getAvg = (list) => {
       const scores = list.map(s => {
          // Check for key at root (SkillEngine output) or inside skillScores container
          const val = s[key] ?? s.skillScores?.[key] ?? 0;
          return val;
       }).filter(v => typeof v === 'number');
       return scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    };

    const recentAvg = getAvg(recent);
    const olderAvg = getAvg(older);

    if (recentAvg > olderAvg + 3) return 'up';
    if (recentAvg < olderAvg - 3) return 'down';
    return 'neutral';
  };

  // Canonical 5-Axis Skill Engine Layout
  const data = [
    { subject: 'Braking', key: 'brakingControl', A: dna.brakingControl || 0, fullMark: 100, desc: 'Deceleration efficiency & modulation', trend: calculateTrend('brakingControl') },
    { subject: 'Steering', key: 'steeringDiscipline', A: dna.steeringDiscipline || 0, fullMark: 100, desc: 'Input smoothness & limit management', trend: calculateTrend('steeringDiscipline') },
    { subject: 'Throttle', key: 'throttleDiscipline', A: dna.throttleDiscipline || 0, fullMark: 100, desc: 'Traction management & exit speed', trend: calculateTrend('throttleDiscipline') },
    { subject: 'Consistency', key: 'consistency', A: dna.consistency || 0, fullMark: 100, desc: 'Lap-to-lap variance', trend: calculateTrend('consistency') },
    { subject: 'Adaptability', key: 'adaptability', A: dna.adaptability || 0, fullMark: 100, desc: 'Pace recovery & learning rate', trend: calculateTrend('adaptability') },
  ];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-black/95 border border-purple-500/30 p-2 rounded-lg shadow-2xl backdrop-blur-md">
          <p className="text-[10px] font-bold text-white uppercase tracking-wider mb-1 flex items-center justify-between gap-4">
             {payload[0].payload.subject}
             <span className="text-purple-400 font-mono">{payload[0].value}%</span>
          </p>
          <p className="text-[9px] text-white/60 leading-tight max-w-[120px]">
             {payload[0].payload.desc}
          </p>
        </div>
      );
    }
    return null;
  };

  const chartBlock = (
    <div className="h-[250px] w-full relative group">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="75%" data={data}>
          <PolarGrid stroke="#27272a" />
          <PolarAngleAxis 
            dataKey="subject" 
            tick={(props) => {
              const { x, y, payload } = props;
              const item = data.find(d => d.subject === payload.value);
              const TrendIcon = item?.trend === 'up' ? TrendingUp : item?.trend === 'down' ? TrendingDown : null;
              
              return (
                <g transform={`translate(${x},${y})`}>
                  <text
                    x={0}
                    y={0}
                    dy={4}
                    textAnchor="middle"
                    fill="#71717a"
                    fontSize={10}
                    fontWeight={500}
                  >
                    {payload.value}
                  </text>
                  {TrendIcon && (
                    <foreignObject x={-4} y={6} width={10} height={10}>
                      <TrendIcon className={`w-2.5 h-2.5 ${item.trend === 'up' ? 'text-green-500' : 'text-rose-500'}`} />
                    </foreignObject>
                  )}
                </g>
              );
            }}
          />
          <PolarRadiusAxis 
            angle={30} 
            domain={[0, 100]} 
            tick={false} 
            axisLine={false} 
          />
          <Tooltip content={<CustomTooltip />} cursor={false} />
          <Radar
            name="Driver"
            dataKey="A"
            stroke="var(--game-color, #a855f7)"
            strokeWidth={2}
            fill="var(--game-color, #a855f7)"
            fillOpacity={0.4}
            animationBegin={0}
            animationDuration={1500}
          />
          <Radar
            dataKey="A"
            stroke="var(--game-color, #a855f7)"
            strokeWidth={1}
            fill="transparent"
            strokeOpacity={0.3}
          />
        </RadarChart>
      </ResponsiveContainer>
      
      {/* Archetype Overlay Badge (Visible on parent hover) */}
      <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-2 opacity-0 group-hover:opacity-100 transition-opacity">
         <div className="bg-black/90 border border-white/15/50 rounded-full px-3 py-1 flex items-center gap-2 shadow-xl backdrop-blur-sm">
            <ArchetypeIcon className={`w-3.5 h-3.5 ${archetype.color}`} />
            <span className="text-[10px] font-bold text-white uppercase tracking-wider mobile-hidden">{archetype.name}</span>
         </div>
      </div>
    </div>
  );

  if (noWrapper) return chartBlock;

  return (
    <Card className={`bg-white/5/50 border-white/10 backdrop-blur overflow-hidden ${className}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-bold text-white/60 uppercase tracking-widest flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-white/60" /> Driver Skill Profile
          </CardTitle>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-black border border-white/15">
             <ArchetypeIcon className={`w-3 h-3 ${archetype.color}`} />
             <span className={`text-[9px] font-bold uppercase ${archetype.color}`}>{archetype.name}</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4">
        {chartBlock}
        <div className="mt-4 pt-4 border-t border-white/10/50">
           <p className="text-[10px] text-white/70 leading-tight">
             {archetype.description}
           </p>
        </div>
      </CardContent>
    </Card>
  );
}

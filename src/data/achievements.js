import { 
  Trophy, 
  Target, 
  Shield, 
  Zap, 
  Gauge, 
  Compass, 
  Activity,
  Award,
  Medal,
  Star,
  CheckCircle2,
  Layers,
  Infinity
} from 'lucide-react';

/**
 * DDRE Achievement Registry
 * Tiered achievements (Bronze, Silver, Gold) with technical progression.
 */
export const ACHIEVEMENT_REGISTRY = {
  global: [
    {
      id: 'first_steps',
      name: 'First Steps',
      desc: 'Complete your first telemetry session',
      icon: CheckCircle2,
      tiers: [
        { level: 'Bronze', target: 1, label: '1 Session' },
      ],
      metric: 'total_sessions',
      color: 'text-green-400'
    },
    {
      id: 'dedicated_driver',
      name: 'Dedicated Driver',
      desc: 'Accumulate sessions across any game',
      icon: Trophy,
      tiers: [
        { level: 'Bronze', target: 10, label: '10 Sessions' },
        { level: 'Silver', target: 50, label: '50 Sessions' },
        { level: 'Gold', target: 100, label: '100 Sessions' }
      ],
      metric: 'total_sessions',
      color: 'text-blue-400'
    },
    {
      id: 'track_explorer',
      name: 'Track Explorer',
      desc: 'Drive on unique tracks across all sims',
      icon: Compass,
      tiers: [
        { level: 'Bronze', target: 5, label: '5 Tracks' },
        { level: 'Silver', target: 15, label: '15 Tracks' },
        { level: 'Gold', target: 30, label: '30 Tracks' }
      ],
      metric: 'unique_tracks',
      color: 'text-cyan-400'
    }
  ],

  pmr: [
    {
      id: 'pmr_factory_master',
      name: 'PMR Factory Specialist',
      desc: 'Complete official Factory Driver challenges',
      icon: Target,
      tiers: [
        { level: 'Bronze', target: 5, label: '5 Challenges' },
        { level: 'Silver', target: 12, label: '12 Challenges' },
        { level: 'Gold', target: 17, label: 'All 17 Verified!' }
      ],
      metric: 'pmr_challenges_completed',
      color: 'text-amber-400'
    },
    {
      id: 'pmr_consistency',
      name: 'PMR Metronome',
      desc: 'Maintain high consistency in PMR sessions',
      icon: Activity,
      tiers: [
        { level: 'Bronze', target: 85, label: '85% Consistency' },
        { level: 'Silver', target: 92, label: '92% Consistency' },
        { level: 'Gold', target: 98, label: 'Elite 98%' }
      ],
      metric: 'dna_consistency',
      color: 'text-emerald-400'
    },
    {
      id: 'pmr_speed_demon',
      name: 'Cathedral Pace',
      desc: 'Reach elite speed scores in PMR challenges',
      icon: Zap,
      tiers: [
        { level: 'Bronze', target: 70, label: '70% Speed' },
        { level: 'Silver', target: 85, label: '85% Speed' },
        { level: 'Gold', target: 95, label: '95% Speed (WR Pace)' }
      ],
      metric: 'dna_speed',
      color: 'text-rose-400'
    }
  ],

  acevo: [
    {
      id: 'acevo_early_adopter',
      name: 'ACEvo Pioneer',
      desc: 'Establish your presence in AC EVO',
      icon: Star,
      tiers: [
        { level: 'Bronze', target: 5, label: '5 Sessions' },
        { level: 'Silver', target: 20, label: '20 Sessions' },
        { level: 'Gold', target: 50, label: '50 Sessions' }
      ],
      metric: 'total_sessions',
      color: 'text-purple-400'
    },
    {
      id: 'acevo_brake_master',
      name: 'Evo Braking Mastery',
      desc: 'Technical brake control in ACEvo',
      icon: Shield,
      tiers: [
        { level: 'Bronze', target: 80, label: '80% Brake Score' },
        { level: 'Silver', target: 90, label: '90% Brake Score' },
        { level: 'Gold', target: 96, label: 'Elite Trail Braking' }
      ],
      metric: 'dna_brakeMastery',
      color: 'text-orange-400'
    }
  ],
  
  fusion: [
    {
      id: 'fusion_triple_crown',
      name: 'The Triple Crown',
      desc: 'Elite Targets at Le Mans (LMU), Monza (ACC/PMR), and Nordschleife (PMR)',
      icon: Trophy,
      tiers: [
        { level: 'Gold', target: 3, label: '3 Iconic Wins' }
      ],
      metric: 'track_mastery_icons',
      color: 'text-amber-500'
    },
    {
      id: 'fusion_sim_hopper',
      name: 'Sim-Hopper',
      desc: 'Master the physics of multiple racing engines',
      icon: Infinity,
      tiers: [
        { level: 'Bronze', target: 2, label: '2 Sims' },
        { level: 'Silver', target: 4, label: '4 Sims' },
        { level: 'Gold', target: 6, label: 'All Sims Engaged' }
      ],
      metric: 'unique_sims',
      color: 'text-fuchsia-400'
    }
  ]
};

/**
 * Calculates current progress for a specific metric
 * @param {Object} achievement The achievement definition
 * @param {Array} sessions Raw session data
 * @param {Object} gameMetrics Pre-calculated game-specific metrics
 */
export function calculateAchievementProgress(achievement, sessions, gameMetrics) {
  const { metric, id } = achievement;
  
  // 1. Handle Global Sessions/Tracks
  if (metric === 'total_sessions') return sessions.length;
  if (metric === 'unique_tracks') {
    return new Set(sessions.map(s => s.track_name).filter(Boolean)).size;
  }
  
  // 2. Handle Game-Specific DNA and Count Metrics
  // Extract game prefix if exists (e.g., "pmr_")
  const game = Object.keys(gameMetrics).find(g => id.startsWith(g));
  const metrics = game ? gameMetrics[game] : null;

  if (metrics) {
    if (metric === 'pmr_challenges_completed') {
      // Find sessions with 'isChallenge' flag or matching challenge data
      return sessions.filter(s => s.game === 'pmr' && (s.is_challenge || s.markers?.markers?.includes('Challenge Completed'))).length;
    }

    if (metric.startsWith('dna_')) {
      const dnaKey = metric.replace('dna_', '');
      // Use pre-calculated rawDNA from the logbook's metrics
      return metrics.rawDNA?.[dnaKey] || 0;
    }
    
    // Fallback to metrics direct keys (e.g., consistency)
    if (metrics[metric] !== undefined) return metrics[metric];
  }

  // 3. Handle Fusion Metrics (Cross-Sim)
  if (metric === 'unique_sims') {
    return new Set(sessions.map(s => s.game).filter(Boolean)).size;
  }

  if (metric === 'track_mastery_icons') {
    // Requires sessions with elite targets on specific tracks
    const specificTracks = ['Circuit de la Sarthe', 'Monza', 'Nordschleife'];
    const mastered = new Set();
    
    sessions.forEach(s => {
      const track = s.track_name?.toLowerCase();
      // Simple fuzzy check for the iconic tracks
      if (track?.includes('sarthe') || track?.includes('mans')) {
         if (s.lap_time && s.performance_score >= 95) mastered.add('Le Mans');
      }
      if (track?.includes('monza')) {
         if (s.lap_time && s.performance_score >= 95) mastered.add('Monza');
      }
      if (track?.includes('nordschleife') || track?.includes('nurburgring')) {
         if (s.lap_time && s.performance_score >= 95) mastered.add('Nordschleife');
      }
    });
    
    return mastered.size;
  }

  return 0;
}

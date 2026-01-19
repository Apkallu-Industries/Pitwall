import React, { useMemo } from 'react';
import { Badge } from "@core/components/ui/badge";
import { Trophy, Sparkles, Shield } from 'lucide-react';
import { getRatingLevel } from '@/utils/scoreCalculation';
import { motion } from 'framer-motion';
import { cn } from "@/lib/utils";

export default function DriverRatingPlate({ score, gameCode, onClick, className }) {
  const level = useMemo(() => getRatingLevel(score), [score]);
  
  // Game-specific glows
  const gameColors = {
    acc: 'rgba(168, 85, 247, 0.4)',      // Purple
    acevo: 'rgba(244, 63, 110, 0.4)',    // Rose
    pmr: 'rgba(245, 158, 11, 0.4)',      // Amber
    lmu: 'rgba(6, 182, 212, 0.4)',       // Cyan
    iracing: 'rgba(16, 185, 129, 0.4)',  // Emerald
  };

  const glowColor = gameColors[gameCode] || 'rgba(168, 85, 247, 0.4)';

  // Particle configuration for Cathedral rank
  const particles = useMemo(() => {
    if (score < 588) return [];
    return Array.from({ length: 12 }).map((_, i) => ({
      id: i,
      left: `${10 + Math.random() * 80}%`,
      delay: Math.random() * 2,
      duration: 1.5 + Math.random() * 1.5,
      size: 1 + Math.random() * 2
    }));
  }, [score]);

  return (
    <motion.div 
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={cn(
        `group cursor-pointer relative flex items-center gap-3 px-4 py-1 rounded-xl border transition-all duration-300 ${level.aura} overflow-hidden`,
        className
      )}
      style={{
        boxShadow: score >= 540 ? `0 0 20px -5px ${glowColor}` : 'none'
      }}
    >
      {/* Phase 7.3: Kinetic Aura Sweep (Platinum+) */}
      {score >= 540 && (
        <>
          <motion.div
            animate={{
              rotate: [0, 360],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "linear"
            }}
            className="absolute inset-[-150%] opacity-30 pointer-events-none"
            style={{
              background: `conic-gradient(from 0deg, transparent, ${glowColor}, transparent 20%, ${glowColor}, transparent 50%, ${glowColor}, transparent 80%)`,
            }}
          />
          {/* Inner pulse */}
          <motion.div 
            animate={{ opacity: [0.1, 0.3, 0.1] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="absolute inset-0 bg-white/5 pointer-events-none"
          />
        </>
      )}

      {/* Cathedral Particle System (588+) */}
      {score >= 588 && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {particles.map(p => (
            <motion.div
              key={p.id}
              initial={{ y: 60, opacity: 0 }}
              animate={{ 
                y: -10, 
                opacity: [0, 1, 1, 0],
                x: [0, (Math.random() - 0.5) * 20] 
              }}
              transition={{
                duration: p.duration,
                repeat: Infinity,
                delay: p.delay,
                ease: "easeOut"
              }}
              className="absolute w-px h-px rounded-full bg-white shadow-[0_0_8px_1px_rgba(255,255,255,0.8)]"
              style={{ left: p.left, width: p.size, height: p.size }}
            />
          ))}
        </div>
      )}

      {/* Decorative background glow */}
      <div 
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity blur-xl rounded-xl"
        style={{ backgroundColor: glowColor }}
      />

      <div className="relative flex items-center gap-2.5">
        <div className={`p-1.5 rounded-lg bg-black/50 border border-white/5`}>
          {score >= 540 ? (
            <Trophy className={`w-4 h-4 ${level.color}`} />
          ) : score >= 450 ? (
            <Shield className={`w-4 h-4 ${level.color}`} />
          ) : (
            <Sparkles className={`w-4 h-4 ${level.color}`} />
          )}
        </div>
        
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 text-nowrap">
            <span className="text-[8px] uppercase tracking-widest font-bold text-white/60">
              Driver Rating
            </span>
            {score >= 588 && (
               <Badge className="h-3 text-[8px] bg-purple-500/20 text-purple-400 border-purple-500/30 px-1 py-0 uppercase animate-pulse">
                 Cathedral
               </Badge>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-base font-black font-mono tracking-tighter ${level.color}`}>
              {score}
            </span>
            <span className="text-[10px] font-bold text-white/80">
              {level.name}
            </span>
          </div>
        </div>
      </div>

      {/* Level bar indicator */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10 overflow-hidden rounded-b-xl">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${(score / 600) * 100}%` }}
          className={`h-full bg-gradient-to-r from-transparent via-current to-current ${level.color.replace('text-', 'bg-')}`}
        />
      </div>
    </motion.div>
  );
}

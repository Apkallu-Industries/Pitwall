// src/sims/LMU/components/icons/AnimatedBatteryIcon.jsx
// Cinematic pulsing battery icon for Hybrid Regen widget

import React from 'react';

export function AnimatedBatteryIcon({ batteryLevel = 100, chargeRate = 0, className = '' }) {
    // Determine color based on battery level
    const getColor = () => {
        if (batteryLevel > 60) return '#22c55e'; // Green
        if (batteryLevel > 30) return '#eab308'; // Yellow
        return '#ef4444'; // Red
    };

    const isCharging = chargeRate > 0.5;
    const fillHeight = Math.max(0, Math.min(100, batteryLevel));

    return (
        <svg
            viewBox="0 0 64 100"
            className={`${className}`}
            style={{ filter: 'drop-shadow(0 0 8px rgba(34, 197, 94, 0.4))' }}
        >
            <defs>
                {/* Glow effect */}
                <filter id="energyGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="2" result="blur" />
                    <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>

                {/* Energy flow gradient */}
                <linearGradient id="energyFlow" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor={getColor()} stopOpacity="0.3">
                        <animate
                            attributeName="offset"
                            values="0;0.5;0"
                            dur="1.5s"
                            repeatCount="indefinite"
                        />
                    </stop>
                    <stop offset="50%" stopColor={getColor()} stopOpacity="0.8">
                        <animate
                            attributeName="offset"
                            values="0.5;1;0.5"
                            dur="1.5s"
                            repeatCount="indefinite"
                        />
                    </stop>
                    <stop offset="100%" stopColor={getColor()} stopOpacity="0.3" />
                </linearGradient>

                {/* Pulsing animation for charging state */}
                <radialGradient id="chargePulse" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={getColor()} stopOpacity="0.6">
                        <animate
                            attributeName="stopOpacity"
                            values="0.6;1;0.6"
                            dur="0.8s"
                            repeatCount="indefinite"
                        />
                    </stop>
                    <stop offset="100%" stopColor={getColor()} stopOpacity="0" />
                </radialGradient>
            </defs>

            {/* Battery terminal */}
            <rect x="20" y="2" width="24" height="8" rx="2" fill="#666" />

            {/* Battery body outline */}
            <rect
                x="4"
                y="10"
                width="56"
                height="86"
                rx="6"
                fill="none"
                stroke="#444"
                strokeWidth="3"
            />

            {/* Battery fill level */}
            <rect
                x="8"
                y={14 + (78 * (100 - fillHeight) / 100)}
                width="48"
                height={78 * fillHeight / 100}
                rx="3"
                fill={isCharging ? 'url(#energyFlow)' : getColor()}
                opacity={isCharging ? 1 : 0.8}
            />

            {/* Energy segments */}
            {[0, 1, 2, 3].map(i => (
                <rect
                    key={i}
                    x="10"
                    y={75 - i * 18}
                    width="44"
                    height="14"
                    rx="2"
                    fill="none"
                    stroke={fillHeight > (i + 1) * 25 ? getColor() : '#333'}
                    strokeWidth="1"
                    opacity={fillHeight > (i + 1) * 25 ? 0.6 : 0.3}
                />
            ))}

            {/* Charging bolt icon */}
            {isCharging && (
                <g filter="url(#energyGlow)">
                    <path
                        d="M36 30 L26 52 L32 52 L28 70 L42 45 L35 45 L40 30 Z"
                        fill="#fff"
                        opacity="0.9"
                    >
                        <animate
                            attributeName="opacity"
                            values="0.9;0.4;0.9"
                            dur="0.5s"
                            repeatCount="indefinite"
                        />
                    </path>
                </g>
            )}
        </svg>
    );
}

export default AnimatedBatteryIcon;

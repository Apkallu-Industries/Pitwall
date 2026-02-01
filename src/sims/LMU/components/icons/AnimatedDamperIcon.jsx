// src/sims/LMU/components/icons/AnimatedDamperIcon.jsx
// Cinematic animated suspension damper icon for Rake & Ride Height widget

import React from 'react';

export function AnimatedDamperIcon({
    compression = 0.5, // 0-1, current compression state
    bumpForce = 0,     // Positive = bump (compression)
    reboundForce = 0,  // Positive = rebound (extension)
    className = ''
}) {
    // Clamp compression between 0 and 1
    const comp = Math.max(0, Math.min(1, compression));

    // Calculate damper position (spring compression visualization)
    const springTop = 20 + (comp * 30); // Moves down when compressed
    const springBottom = 80;
    const springHeight = springBottom - springTop;

    // Colors based on forces
    const bumpColor = bumpForce > 0.3 ? '#ef4444' : '#666';
    const reboundColor = reboundForce > 0.3 ? '#22c55e' : '#666';
    const bumpOpacity = Math.min(1, 0.4 + bumpForce);
    const reboundOpacity = Math.min(1, 0.4 + reboundForce);

    return (
        <svg
            viewBox="0 0 80 120"
            className={className}
            style={{ filter: 'drop-shadow(0 0 6px rgba(255, 255, 255, 0.2))' }}
        >
            <defs>
                {/* Metallic gradient for damper body */}
                <linearGradient id="damperBody" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#333" />
                    <stop offset="30%" stopColor="#555" />
                    <stop offset="50%" stopColor="#666" />
                    <stop offset="70%" stopColor="#555" />
                    <stop offset="100%" stopColor="#333" />
                </linearGradient>

                {/* Pulsing glow for bump */}
                <filter id="bumpGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="2" result="blur" />
                    <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>

                {/* Pulsing glow for rebound */}
                <filter id="reboundGlow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="2" result="blur" />
                    <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
            </defs>

            {/* Top mount */}
            <rect x="30" y="5" width="20" height="10" rx="2" fill="#444" />

            {/* Damper outer tube (hollow) */}
            <rect
                x="28"
                y="15"
                width="24"
                height="50"
                rx="4"
                fill="none"
                stroke="url(#damperBody)"
                strokeWidth="3"
            />

            {/* Inner shaft (moves with compression) */}
            <rect
                x="35"
                y={springTop}
                width="10"
                height={springHeight}
                rx="2"
                fill="#888"
            />

            {/* Bump zone indicator (upper section) */}
            <g filter={bumpForce > 0.3 ? "url(#bumpGlow)" : ""}>
                <rect
                    x="32"
                    y="20"
                    width="16"
                    height="18"
                    rx="2"
                    fill={bumpColor}
                    opacity={bumpOpacity}
                >
                    {bumpForce > 0.3 && (
                        <animate
                            attributeName="opacity"
                            values={`${bumpOpacity};${bumpOpacity * 0.5};${bumpOpacity}`}
                            dur="0.3s"
                            repeatCount="indefinite"
                        />
                    )}
                </rect>
                {/* Down arrow for bump/compression */}
                <path
                    d="M40 24 L45 31 L42 31 L42 35 L38 35 L38 31 L35 31 Z"
                    fill="#fff"
                    opacity={bumpForce > 0.2 ? 0.9 : 0.4}
                >
                    {bumpForce > 0.3 && (
                        <animate
                            attributeName="opacity"
                            values="0.9;0.4;0.9"
                            dur="0.2s"
                            repeatCount="indefinite"
                        />
                    )}
                </path>
            </g>

            {/* Rebound zone indicator (lower section) */}
            <g filter={reboundForce > 0.3 ? "url(#reboundGlow)" : ""}>
                <rect
                    x="32"
                    y="42"
                    width="16"
                    height="18"
                    rx="2"
                    fill={reboundColor}
                    opacity={reboundOpacity}
                >
                    {reboundForce > 0.3 && (
                        <animate
                            attributeName="opacity"
                            values={`${reboundOpacity};${reboundOpacity * 0.5};${reboundOpacity}`}
                            dur="0.3s"
                            repeatCount="indefinite"
                        />
                    )}
                </rect>
                {/* Up arrow for rebound/extension */}
                <path
                    d="M40 56 L45 49 L42 49 L42 45 L38 45 L38 49 L35 49 Z"
                    fill="#fff"
                    opacity={reboundForce > 0.2 ? 0.9 : 0.4}
                >
                    {reboundForce > 0.3 && (
                        <animate
                            attributeName="opacity"
                            values="0.9;0.4;0.9"
                            dur="0.2s"
                            repeatCount="indefinite"
                        />
                    )}
                </path>
            </g>

            {/* Spring coils */}
            <g stroke="#aaa" strokeWidth="2" fill="none">
                {[0, 1, 2, 3, 4].map(i => {
                    const y = 70 + i * 8;
                    const amplitude = 8 - (comp * 3);
                    return (
                        <path
                            key={i}
                            d={`M32 ${y} Q40 ${y - amplitude} 48 ${y}`}
                            opacity={0.6 + (i * 0.08)}
                        />
                    );
                })}
            </g>

            {/* Bottom mount */}
            <rect x="26" y="108" width="28" height="8" rx="2" fill="#444" />

            {/* Labels */}
            <text x="60" y="32" fill={bumpColor} fontSize="8" fontWeight="bold" opacity={bumpOpacity}>
                BUMP
            </text>
            <text x="60" y="55" fill={reboundColor} fontSize="8" fontWeight="bold" opacity={reboundOpacity}>
                REB
            </text>
        </svg>
    );
}

export default AnimatedDamperIcon;

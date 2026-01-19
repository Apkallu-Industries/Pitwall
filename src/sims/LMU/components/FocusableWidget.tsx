// components/FocusableWidget.tsx
// Wrapper component that adds consistent focus behavior to any widget

import React from 'react';
import type { CSSProperties } from 'react';
import { useWidgetFocus } from '../hooks/useWidgetFocus';

interface FocusableWidgetProps {
  /**
   * Widget content
   */
  children: (isFocused: boolean) => React.ReactNode;
  
  /**
   * Widget title for header
   */
  title: string;
  
  /**
   * Optional unique ID (auto-generated if not provided)
   */
  id?: string;
  
  /**
   * Optional subtitle/info (e.g., "24 cars • Zoom: 1.5x")
   */
  info?: string;
  
  /**
   * Keyboard shortcut to toggle focus (e.g., 'f', 't', 'm')
   */
  toggleKey?: string;
  
  /**
   * Additional className for the container
   */
  className?: string;
  
  /**
   * Additional styles for the container
   */
  style?: CSSProperties;
  
  /**
   * Called when widget gains focus
   */
  onFocus?: () => void;
  
  /**
   * Called when widget loses focus
   */
  onBlur?: () => void;
  
  /**
   * If true, widget starts focused
   */
  autoFocus?: boolean;
  
  /**
   * Custom hint text when not focused (default: "Click or Shift+Wheel")
   */
  hint?: string;
  
  /**
   * If true, hides the header
   */
  hideHeader?: boolean;
}

/**
 * Wrapper component for interactive widgets with focus state
 * 
 * @example
 * ```tsx
 * <FocusableWidget title="TRACK MAP" toggleKey="m" info="24 cars">
 *   {(isFocused) => (
 *     <TrackMapContent isFocused={isFocused} />
 *   )}
 * </FocusableWidget>
 * ```
 */
export const FocusableWidget: React.FC<FocusableWidgetProps> = ({
  children,
  title,
  id,
  info,
  toggleKey,
  className = '',
  style = {},
  onFocus,
  onBlur,
  autoFocus = false,
  hint = 'Click or Shift+Wheel',
  hideHeader = false
}) => {
  const { isFocused, containerRef, handleClick } = useWidgetFocus({
    id,
    name: title,
    toggleKey,
    onFocus,
    onBlur,
    autoFocus
  });
  
  const focusedStyle: CSSProperties = {
    border: '3px solid #00ff00',
    boxShadow: '0 0 20px rgba(0, 255, 0, 0.3)'
  };
  
  const normalStyle: CSSProperties = {
    border: '1px solid rgba(255, 255, 255, 0.1)',
    boxShadow: 'none'
  };
  
  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      className={`h-full bg-surface-2 rounded-lg p-4 flex flex-col transition-all ${className}`}
      style={{
        ...(isFocused ? focusedStyle : normalStyle),
        cursor: isFocused ? 'default' : 'pointer',
        ...style
      }}
    >
      {/* Header */}
      {!hideHeader && (
        <div className="text-sm text-text-secondary font-semibold mb-2 text-center flex justify-between items-center">
          <span>
            {title}
            {isFocused && <span className="text-green-400 ml-2">● ACTIVE</span>}
          </span>
          <span className="text-xs text-text-tertiary">
            {info}
            {!isFocused && hint && <span className="ml-2 opacity-60">({hint})</span>}
            {toggleKey && <span className="ml-2 opacity-60">[{toggleKey.toUpperCase()}]</span>}
          </span>
        </div>
      )}
      
      {/* Content */}
      <div className="flex-1 relative">
        {children(isFocused)}
      </div>
    </div>
  );
};

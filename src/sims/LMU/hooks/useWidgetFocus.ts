// hooks/useWidgetFocus.ts
// Reusable focus state management for interactive widgets
// Allows widgets to "claim" mouse wheel and keyboard events when active

import { useState, useEffect, useRef, useId } from 'react';

interface UseWidgetFocusOptions {
  /**
   * Unique ID for this widget (auto-generated if not provided)
   */
  id?: string;

  /**
   * Widget name for debugging/logging
   */
  name?: string;

  /**
   * Keyboard shortcut to toggle focus (e.g., 'f', 't', 'm')
   * Only works when no input elements are focused
   */
  toggleKey?: string;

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
}

interface UseWidgetFocusReturn {
  /**
   * Whether this widget currently has focus
   */
  isFocused: boolean;

  /**
   * Ref to attach to the widget container
   */
  containerRef: React.RefObject<HTMLDivElement>;

  /**
   * Handler to attach to onClick
   */
  handleClick: () => void;

  /**
   * Manually set focus state
   */
  setFocused: (focused: boolean) => void;
}

/**
 * Hook for managing widget focus state
 * (Standalone version - Context removed to fix 500 error)
 */
export function useWidgetFocus(options: UseWidgetFocusOptions = {}): UseWidgetFocusReturn {
  const { id: providedId, name = 'Widget', toggleKey, onFocus, onBlur, autoFocus = false } = options;

  // Generate unique ID
  const generatedId = useId();
  const widgetId = providedId || generatedId;

  const [isFocused, setIsFocused] = useState(autoFocus);
  const containerRef = useRef<HTMLDivElement>(null);

  // Handle click to focus
  const handleClick = () => {
    if (!isFocused) {
      setIsFocused(true);
      onFocus?.();
    }
  };

  // Handle click outside to blur
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (isFocused) {
          setIsFocused(false);
          onBlur?.();
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isFocused, onBlur]);

  // Handle keyboard shortcut
  useEffect(() => {
    if (!toggleKey) return;

    const handleKeyPress = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (e.key.toLowerCase() === toggleKey.toLowerCase()) {
        setIsFocused(prev => {
          const newState = !prev;
          if (newState) {
            onFocus?.();
          } else {
            onBlur?.();
          }
          return newState;
        });
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [toggleKey, onFocus, onBlur]);

  const setFocused = (focused: boolean) => {
    if (focused !== isFocused) {
      setIsFocused(focused);
      if (focused) {
        onFocus?.();
      } else {
        onBlur?.();
      }
    }
  };

  return {
    isFocused,
    containerRef,
    handleClick,
    setFocused
  };
}

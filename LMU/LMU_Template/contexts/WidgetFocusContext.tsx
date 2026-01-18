// contexts/WidgetFocusContext.tsx
// Global focus manager - ensures only one widget is active at a time
// Provides Tab cycling between widgets

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';

interface WidgetRegistration {
  id: string;
  name: string;
  toggleKey?: string;
  focus: () => void;
  blur: () => void;
}

interface WidgetFocusContextValue {
  /**
   * ID of currently focused widget (if any)
   */
  focusedWidgetId: string | null;
  
  /**
   * Register a widget with the global manager
   */
  registerWidget: (widget: WidgetRegistration) => void;
  
  /**
   * Unregister a widget
   */
  unregisterWidget: (id: string) => void;
  
  /**
   * Request focus for a widget (blurs others)
   */
  requestFocus: (id: string) => void;
  
  /**
   * Blur a specific widget
   */
  blurWidget: (id: string) => void;
  
  /**
   * Blur all widgets
   */
  blurAll: () => void;
  
  /**
   * Focus next widget in cycle
   */
  focusNext: () => void;
  
  /**
   * Focus previous widget in cycle
   */
  focusPrevious: () => void;
}

const WidgetFocusContext = createContext<WidgetFocusContextValue | null>(null);

export const useWidgetFocusContext = () => {
  const context = useContext(WidgetFocusContext);
  if (!context) {
    throw new Error('useWidgetFocusContext must be used within WidgetFocusProvider');
  }
  return context;
};

interface WidgetFocusProviderProps {
  children: React.ReactNode;
  /**
   * If true, allow multiple widgets to be focused simultaneously
   */
  allowMultipleFocus?: boolean;
  /**
   * If true, enable Tab/Shift+Tab cycling
   */
  enableTabCycling?: boolean;
}

export const WidgetFocusProvider: React.FC<WidgetFocusProviderProps> = ({
  children,
  allowMultipleFocus = false,
  enableTabCycling = true
}) => {
  const [focusedWidgetId, setFocusedWidgetId] = useState<string | null>(null);
  const widgetsRef = useRef<Map<string, WidgetRegistration>>(new Map());
  
  const registerWidget = useCallback((widget: WidgetRegistration) => {
    widgetsRef.current.set(widget.id, widget);
    console.log(`[Focus Manager] Registered widget: ${widget.name} (${widget.id})${widget.toggleKey ? ` [${widget.toggleKey.toUpperCase()}]` : ''}`);
  }, []);
  
  const unregisterWidget = useCallback((id: string) => {
    widgetsRef.current.delete(id);
    if (focusedWidgetId === id) {
      setFocusedWidgetId(null);
    }
    console.log(`[Focus Manager] Unregistered widget: ${id}`);
  }, [focusedWidgetId]);
  
  const requestFocus = useCallback((id: string) => {
    const widget = widgetsRef.current.get(id);
    if (!widget) return;
    
    // If single focus mode, blur all others first
    if (!allowMultipleFocus && focusedWidgetId !== id) {
      widgetsRef.current.forEach((w, widgetId) => {
        if (widgetId !== id) {
          w.blur();
        }
      });
    }
    
    widget.focus();
    setFocusedWidgetId(id);
    console.log(`[Focus Manager] Focused: ${widget.name}`);
  }, [allowMultipleFocus, focusedWidgetId]);
  
  const blurWidget = useCallback((id: string) => {
    const widget = widgetsRef.current.get(id);
    if (!widget) return;
    
    widget.blur();
    if (focusedWidgetId === id) {
      setFocusedWidgetId(null);
    }
    console.log(`[Focus Manager] Blurred: ${widget.name}`);
  }, [focusedWidgetId]);
  
  const blurAll = useCallback(() => {
    widgetsRef.current.forEach(widget => widget.blur());
    setFocusedWidgetId(null);
    console.log('[Focus Manager] Blurred all widgets');
  }, []);
  
  const focusNext = useCallback(() => {
    const widgets = Array.from(widgetsRef.current.entries());
    if (widgets.length === 0) return;
    
    const currentIndex = widgets.findIndex(([id]) => id === focusedWidgetId);
    const nextIndex = (currentIndex + 1) % widgets.length;
    const [nextId, nextWidget] = widgets[nextIndex];
    
    requestFocus(nextId);
    console.log(`[Focus Manager] Cycled to next: ${nextWidget.name}`);
  }, [focusedWidgetId, requestFocus]);
  
  const focusPrevious = useCallback(() => {
    const widgets = Array.from(widgetsRef.current.entries());
    if (widgets.length === 0) return;
    
    const currentIndex = widgets.findIndex(([id]) => id === focusedWidgetId);
    const prevIndex = currentIndex <= 0 ? widgets.length - 1 : currentIndex - 1;
    const [prevId, prevWidget] = widgets[prevIndex];
    
    requestFocus(prevId);
    console.log(`[Focus Manager] Cycled to previous: ${prevWidget.name}`);
  }, [focusedWidgetId, requestFocus]);
  
  // Global keyboard shortcuts
  useEffect(() => {
    if (!enableTabCycling) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in input
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }
      
      // Tab = cycle forward, Shift+Tab = cycle backward
      if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
          focusPrevious();
        } else {
          focusNext();
        }
      }
      
      // Escape = blur all
      if (e.key === 'Escape') {
        blurAll();
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [enableTabCycling, focusNext, focusPrevious, blurAll]);
  
  const value: WidgetFocusContextValue = {
    focusedWidgetId,
    registerWidget,
    unregisterWidget,
    requestFocus,
    blurWidget,
    blurAll,
    focusNext,
    focusPrevious
  };
  
  return (
    <WidgetFocusContext.Provider value={value}>
      {children}
    </WidgetFocusContext.Provider>
  );
};

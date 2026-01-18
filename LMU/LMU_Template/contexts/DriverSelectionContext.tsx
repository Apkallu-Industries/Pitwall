// contexts/DriverSelectionContext.tsx
// Manages cross-widget driver selection for battle analysis and comparison
// Allows clicking drivers in LiveStandingsWidget to trigger comparison widgets

import React, { createContext, useContext, useState, useCallback } from 'react';
import type { LMUToolsDriver } from '../hooks/useLMUToolsWebSocket';

export interface SelectedDriver {
  driverName: string;
  position: number;
  carClass: string;
  vehicleName: string;
  isPlayer: boolean;
  // Full driver object for deep analysis
  fullDriverData?: LMUToolsDriver;
}

interface DriverSelectionContextValue {
  // Primary selected driver (for single-driver analysis)
  primaryDriver: SelectedDriver | null;
  
  // Secondary driver (for battle/comparison mode)
  secondaryDriver: SelectedDriver | null;
  
  // Selection mode: 'single' or 'battle'
  selectionMode: 'single' | 'battle';
  
  // Actions
  selectDriver: (driver: SelectedDriver, slot?: 'primary' | 'secondary') => void;
  clearSelection: () => void;
  swapDrivers: () => void;
  setSelectionMode: (mode: 'single' | 'battle') => void;
  
  // Helpers
  isDriverSelected: (driverName: string) => boolean;
  getDriverSlot: (driverName: string) => 'primary' | 'secondary' | null;
}

const DriverSelectionContext = createContext<DriverSelectionContextValue | null>(null);

export function DriverSelectionProvider({ children }: { children: React.ReactNode }) {
  const [primaryDriver, setPrimaryDriver] = useState<SelectedDriver | null>(null);
  const [secondaryDriver, setSecondaryDriver] = useState<SelectedDriver | null>(null);
  const [selectionMode, setSelectionMode] = useState<'single' | 'battle'>('single');

  const selectDriver = useCallback((driver: SelectedDriver, slot?: 'primary' | 'secondary') => {
    if (selectionMode === 'single' || slot === 'primary') {
      setPrimaryDriver(driver);
      console.log('[DriverSelection] Primary driver selected:', driver.driverName);
    } else if (selectionMode === 'battle') {
      if (!primaryDriver) {
        // No primary yet, set this as primary
        setPrimaryDriver(driver);
        console.log('[DriverSelection] Primary driver selected (battle mode):', driver.driverName);
      } else if (primaryDriver.driverName === driver.driverName) {
        // Clicking same driver - deselect
        setPrimaryDriver(null);
        console.log('[DriverSelection] Primary driver deselected');
      } else if (!secondaryDriver) {
        // Primary exists, set as secondary
        setSecondaryDriver(driver);
        console.log('[DriverSelection] Secondary driver selected:', driver.driverName);
      } else if (secondaryDriver.driverName === driver.driverName) {
        // Clicking secondary - deselect it
        setSecondaryDriver(null);
        console.log('[DriverSelection] Secondary driver deselected');
      } else {
        // Both slots full, replace secondary
        setSecondaryDriver(driver);
        console.log('[DriverSelection] Secondary driver replaced:', driver.driverName);
      }
    } else if (slot === 'secondary') {
      setSecondaryDriver(driver);
      console.log('[DriverSelection] Secondary driver selected:', driver.driverName);
    }
  }, [selectionMode, primaryDriver, secondaryDriver]);

  const clearSelection = useCallback(() => {
    setPrimaryDriver(null);
    setSecondaryDriver(null);
    console.log('[DriverSelection] Selection cleared');
  }, []);

  const swapDrivers = useCallback(() => {
    if (primaryDriver && secondaryDriver) {
      const temp = primaryDriver;
      setPrimaryDriver(secondaryDriver);
      setSecondaryDriver(temp);
      console.log('[DriverSelection] Drivers swapped');
    }
  }, [primaryDriver, secondaryDriver]);

  const isDriverSelected = useCallback((driverName: string) => {
    return primaryDriver?.driverName === driverName || secondaryDriver?.driverName === driverName;
  }, [primaryDriver, secondaryDriver]);

  const getDriverSlot = useCallback((driverName: string): 'primary' | 'secondary' | null => {
    if (primaryDriver?.driverName === driverName) return 'primary';
    if (secondaryDriver?.driverName === driverName) return 'secondary';
    return null;
  }, [primaryDriver, secondaryDriver]);

  const value: DriverSelectionContextValue = {
    primaryDriver,
    secondaryDriver,
    selectionMode,
    selectDriver,
    clearSelection,
    swapDrivers,
    setSelectionMode,
    isDriverSelected,
    getDriverSlot,
  };

  return (
    <DriverSelectionContext.Provider value={value}>
      {children}
    </DriverSelectionContext.Provider>
  );
}

export function useDriverSelection() {
  const context = useContext(DriverSelectionContext);
  if (!context) {
    throw new Error('useDriverSelection must be used within DriverSelectionProvider');
  }
  return context;
}

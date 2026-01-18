
import { useState, useCallback } from 'react';

// Using an interface for layout items to be explicit about the structure.
export interface LayoutItem {
  id: string;
  x: number; // position as percentage
  y: number;
  width: number; // size as percentage
  height: number;
  isDraggable?: boolean;
  isResizable?: boolean;
}

export type PageLayout = Record<string, LayoutItem>;

const LOCAL_STORAGE_KEY = 'ddre-page-layout';

// Custom hook to manage a dynamic page layout.
export const usePageLayout = (defaultLayout: PageLayout, layoutId: string) => {
  const [layout, setLayout] = useState<PageLayout>(() => {
    try {
      const savedLayout = localStorage.getItem(`${LOCAL_STORAGE_KEY}-${layoutId}`);
      if (savedLayout) {
        // Merge with default to ensure all items are present
        return { ...defaultLayout, ...JSON.parse(savedLayout) };
      }
    } catch (e) {
      console.error('Failed to load layout from local storage:', e);
    }
    return defaultLayout;
  });

  const updateLayoutItem = useCallback((id: string, newProps: Partial<LayoutItem>) => {
    setLayout(prevLayout => {
      const newLayout = {
        ...prevLayout,
        [id]: {
          ...prevLayout[id],
          ...newProps,
        },
      };
      try {
        localStorage.setItem(`${LOCAL_STORAGE_KEY}-${layoutId}`, JSON.stringify(newLayout));
      } catch (e) {
        console.error('Failed to save layout to local storage:', e);
      }
      return newLayout;
    });
  }, [layoutId]);

  const resetLayout = useCallback(() => {
    setLayout(defaultLayout);
    try {
      localStorage.removeItem(`${LOCAL_STORAGE_KEY}-${layoutId}`);
    } catch (e) {
      console.error('Failed to remove layout from local storage:', e);
    }
  }, [defaultLayout, layoutId]);

  return { layout, updateLayoutItem, resetLayout };
};

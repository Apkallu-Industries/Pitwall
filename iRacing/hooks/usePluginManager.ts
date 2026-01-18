import { useState, useCallback } from 'react';
import { pluginRegistry } from '../services/pluginRegistry';

const LOCAL_STORAGE_KEY = 'ddre-active-plugins';

// Get the default active plugins (all core plugins)
const getDefaultActivePlugins = (): string[] => {
    return pluginRegistry.filter(p => p.corePlugin).map(p => p.id);
};

// Load saved state from localStorage
const loadActivePlugins = (): string[] => {
    try {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (saved) {
            return JSON.parse(saved);
        }
    } catch (e) {
        console.error("Failed to load active plugins from localStorage", e);
    }
    return getDefaultActivePlugins();
};

export const usePluginManager = () => {
    const [activePlugins, setActivePlugins] = useState<string[]>(loadActivePlugins);

    const togglePlugin = useCallback((pluginId: string) => {
        setActivePlugins(prev => {
            const newActivePlugins = prev.includes(pluginId)
                ? prev.filter(id => id !== pluginId)
                : [...prev, pluginId];
            
            try {
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newActivePlugins));
            } catch (e) {
                console.error("Failed to save active plugins to localStorage", e);
            }

            return newActivePlugins;
        });
    }, []);

    return { activePlugins, togglePlugin };
};

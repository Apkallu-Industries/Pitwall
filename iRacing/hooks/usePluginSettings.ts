import { useState, useCallback } from 'react';
import { pluginRegistry } from '../services/pluginRegistry';
import { PluginSettingValue, SettingsPreset } from '../types';

const SETTINGS_KEY = 'ddre-plugin-settings';
const PRESETS_KEY = 'ddre-plugin-settings-presets';

// Get the default settings from the registry
const getDefaultSettings = (): Record<string, Record<string, PluginSettingValue>> => {
    const defaults: Record<string, Record<string, PluginSettingValue>> = {};
    pluginRegistry.forEach(plugin => {
        if (plugin.settingsSchema) {
            defaults[plugin.id] = {};
            plugin.settingsSchema.forEach(setting => {
                defaults[plugin.id][setting.id] = setting.defaultValue;
            });
        }
    });
    return defaults;
};

// Load saved state from localStorage and merge with defaults
const loadPluginSettings = (): Record<string, Record<string, PluginSettingValue>> => {
    const defaults = getDefaultSettings();
    try {
        const saved = localStorage.getItem(SETTINGS_KEY);
        if (saved) {
            const savedSettings = JSON.parse(saved);
            // Deep merge defaults with saved settings to ensure new settings are included
            Object.keys(defaults).forEach(pluginId => {
                if (savedSettings[pluginId]) {
                    defaults[pluginId] = { ...defaults[pluginId], ...savedSettings[pluginId] };
                }
            });
            return defaults;
        }
    } catch (e) {
        console.error("Failed to load plugin settings from localStorage", e);
    }
    return defaults;
};

const loadPresets = (): SettingsPreset[] => {
    try {
        const saved = localStorage.getItem(PRESETS_KEY);
        if (saved) {
            return JSON.parse(saved);
        }
    } catch (e) {
        console.error("Failed to load settings presets from localStorage", e);
    }
    return [];
};

export const usePluginSettings = () => {
    const [pluginSettings, setPluginSettings] = useState<Record<string, Record<string, PluginSettingValue>>>(loadPluginSettings);
    const [presets, setPresets] = useState<SettingsPreset[]>(loadPresets);

    const saveSettingsToStorage = (settings: Record<string, Record<string, PluginSettingValue>>) => {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {
            console.error("Failed to save plugin settings to localStorage", e);
        }
    };

    const savePresetsToStorage = (newPresets: SettingsPreset[]) => {
        try {
            localStorage.setItem(PRESETS_KEY, JSON.stringify(newPresets));
        } catch(e) {
            console.error("Failed to save presets to localStorage", e);
        }
    };

    const updateSetting = useCallback((pluginId: string, settingId: string, value: PluginSettingValue) => {
        setPluginSettings(prev => {
            const newSettings = {
                ...prev,
                [pluginId]: {
                    ...(prev[pluginId] || {}),
                    [settingId]: value,
                },
            };
            saveSettingsToStorage(newSettings);
            return newSettings;
        });
    }, []);

    const savePreset = useCallback((name: string) => {
        setPresets(prev => {
            const newPreset: SettingsPreset = { name, settings: pluginSettings };
            const existingIndex = prev.findIndex(p => p.name === name);
            let newPresets;
            if (existingIndex > -1) {
                newPresets = [...prev];
                newPresets[existingIndex] = newPreset;
            } else {
                newPresets = [...prev, newPreset];
            }
            savePresetsToStorage(newPresets);
            return newPresets;
        });
    }, [pluginSettings]);

    const applyPreset = useCallback((name: string) => {
        const presetToApply = presets.find(p => p.name === name);
        if (presetToApply) {
            // Create a fresh settings object merged with defaults to ensure compatibility
            const defaults = getDefaultSettings();
            const newSettings = { ...defaults };
            Object.keys(presetToApply.settings).forEach(pluginId => {
                if (newSettings[pluginId]) { // Only apply settings for known plugins
                    newSettings[pluginId] = { ...newSettings[pluginId], ...presetToApply.settings[pluginId] };
                }
            });
            setPluginSettings(newSettings);
            saveSettingsToStorage(newSettings);
        }
    }, [presets]);

    const deletePreset = useCallback((name: string) => {
        setPresets(prev => {
            const newPresets = prev.filter(p => p.name !== name);
            savePresetsToStorage(newPresets);
            return newPresets;
        });
    }, []);
    
    const importPreset = useCallback((preset: SettingsPreset) => {
        setPresets(prev => {
            const existingIndex = prev.findIndex(p => p.name === preset.name);
            let newPresets;
            if (existingIndex > -1) {
                // Overwrite existing preset with the same name
                newPresets = [...prev];
                newPresets[existingIndex] = preset;
            } else {
                // Add new preset
                newPresets = [...prev, preset];
            }
            savePresetsToStorage(newPresets);
            return newPresets;
        });
    }, []);


    return { 
        pluginSettings, 
        updateSetting,
        presets,
        savePreset,
        applyPreset,
        deletePreset,
        importPreset
    };
};
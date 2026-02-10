import { useState, useEffect, useCallback } from 'react';
import { DriverPersona, LayoutPresetName } from '../types';

export interface CustomLayoutItem {
    id: string;
    x: number; // percentage
    y: number; // percentage
    width: number; // percentage
    height: number; // percentage
    visible: boolean;
}

export type CustomLayout = Record<string, CustomLayoutItem>;

export interface UserLayoutPreset {
    name: string;
    layout: CustomLayout;
}

export interface OverlaySettings {
    overlayEnabled: boolean;
    overlayMode: string;
    transparency: number;
    scale: number;
    layoutPreset: LayoutPresetName;
    font: string;
    fontSize: number;
    theme: string;
    accentColor: string;
    activeWidgets: Record<string, boolean>;
    coachingIntensity: 'Minimal' | 'Standard' | 'Verbose';
    coachingPersona: DriverPersona;
    customLayout: CustomLayout;
    userLayoutPresets: UserLayoutPreset[]; // New field for custom presets
    autoPersonaSwitching: boolean;
    personaMapping: Record<'practice' | 'qualify' | 'race' | 'replay', DriverPersona>;
    personaMoodSync: boolean;
    personaMoodTriggers: {
        onSpin: { to: DriverPersona, enabled: boolean },
        onConsistentLaps: { to: DriverPersona, enabled: boolean, laps: number, tolerance: number }
    };
    voicePackConfig: Record<DriverPersona, { voice: string; rate: string; pitch: string; style: string; }>;
}

export const layoutPresets: Record<LayoutPresetName, { displayName: string; description: string; visibleComponents: string[]; layout?: CustomLayout }> = {
    minimalist: {
        displayName: 'Minimalist',
        description: 'Just the essentials. Shows milestone and radio popups in the top-center.',
        visibleComponents: ['milestones', 'radio'],
        layout: {
            milestones: { id: 'milestones', x: 30, y: 5, width: 40, height: 40, visible: true },
            coaching: { id: 'coaching', x: 0, y: 0, width: 0, height: 0, visible: false },
            radio: { id: 'radio', x: 35, y: 50, width: 30, height: 20, visible: true },
            widgets: { id: 'widgets', x: 0, y: 0, width: 0, height: 0, visible: false },
        }
    },
    fullCoaching: {
        displayName: 'Full Coaching',
        description: 'A dedicated side-panel for live coaching, milestones, and radio messages.',
        visibleComponents: ['milestones', 'coaching', 'radio'],
        layout: {
            milestones: { id: 'milestones', x: 5, y: 5, width: 90, height: 25, visible: true },
            coaching: { id: 'coaching', x: 5, y: 35, width: 90, height: 35, visible: true },
            radio: { id: 'radio', x: 5, y: 75, width: 90, height: 20, visible: true },
            widgets: { id: 'widgets', x: 0, y: 0, width: 0, height: 0, visible: false },
        }
    },
    telemetryHub: {
        displayName: 'Telemetry Hub',
        description: 'A bottom-right panel for custom community-made telemetry widgets.',
        visibleComponents: ['widgets'],
        layout: {
            milestones: { id: 'milestones', x: 0, y: 0, width: 0, height: 0, visible: false },
            coaching: { id: 'coaching', x: 0, y: 0, width: 0, height: 0, visible: false },
            radio: { id: 'radio', x: 0, y: 0, width: 0, height: 0, visible: false },
            widgets: { id: 'widgets', x: 60, y: 55, width: 35, height: 40, visible: true },
        }
    },
    broadcast: {
        displayName: 'Broadcast',
        description: 'For replays and streaming. Shows milestones and other key info in the lower screen area.',
        visibleComponents: ['milestones', 'radio'],
        layout: {
            milestones: { id: 'milestones', x: 30, y: 70, width: 40, height: 25, visible: true },
            coaching: { id: 'coaching', x: 0, y: 0, width: 0, height: 0, visible: false },
            radio: { id: 'radio', x: 5, y: 75, width: 20, height: 20, visible: true },
            widgets: { id: 'widgets', x: 0, y: 0, width: 0, height: 0, visible: false },
        }
    },
    custom: {
        displayName: 'Custom',
        description: 'Drag, drop, and resize components to create your perfect layout.',
        visibleComponents: [] // Components are determined by customLayout
    }
};

const SETTINGS_KEY = 'ddre-overlay-settings';

const defaultSettings: OverlaySettings = {
    overlayEnabled: true,
    overlayMode: 'Standard',
    transparency: 100,
    scale: 100,
    layoutPreset: 'fullCoaching',
    font: 'Roboto Condensed',
    fontSize: 16,
    theme: 'Dark',
    accentColor: '#ef4444',
    activeWidgets: {
        'hello-world': false,
    },
    coachingIntensity: 'Standard',
    coachingPersona: 'Strategist',
    customLayout: {
        milestones: { id: 'milestones', x: 35, y: 2, width: 30, height: 25, visible: true },
        coaching: { id: 'coaching', x: 2, y: 10, width: 25, height: 30, visible: true },
        radio: { id: 'radio', x: 70, y: 70, width: 28, height: 15, visible: false },
        widgets: { id: 'widgets', x: 75, y: 2, width: 23, height: 25, visible: true },
    },
    userLayoutPresets: [], // Initialize with an empty array
    autoPersonaSwitching: true,
    personaMapping: {
        practice: 'Strategist',
        qualify: 'Perfectionist',
        race: 'Resilient',
        replay: 'Explorer',
    },
    personaMoodSync: true,
    personaMoodTriggers: {
        onSpin: { to: 'Resilient', enabled: true },
        onConsistentLaps: { to: 'Strategist', enabled: true, laps: 3, tolerance: 0.3 }
    },
    voicePackConfig: {
        Explorer: { voice: 'en-US-AriaNeural', rate: '+5%', pitch: '+1st', style: 'cheerful' },
        Perfectionist: { voice: 'en-GB-RyanNeural', rate: '0%', pitch: '0st', style: 'analytical' },
        Strategist: { voice: 'en-US-TonyNeural', rate: '-5%', pitch: '-1st', style: 'newscast-casual' },
        Intuitive: { voice: 'en-US-DavisNeural', rate: '-10%', pitch: '-2st', style: 'empathetic' },
        Resilient: { voice: 'en-US-JasonNeural', rate: '+5%', pitch: '+2st', style: 'hopeful' },
    },
};

const loadSettings = (): OverlaySettings => {
    try {
        const saved = localStorage.getItem(SETTINGS_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            // Merge with defaults to ensure new settings are included
            return { 
                ...defaultSettings, 
                ...parsed, 
                activeWidgets: {...defaultSettings.activeWidgets, ...parsed.activeWidgets},
                customLayout: {...defaultSettings.customLayout, ...parsed.customLayout},
                userLayoutPresets: parsed.userLayoutPresets || [], // Ensure userLayoutPresets is loaded
                personaMapping: {...defaultSettings.personaMapping, ...parsed.personaMapping},
                voicePackConfig: {...defaultSettings.voicePackConfig, ...parsed.voicePackConfig},
            };
        }
    } catch (e) {
        console.error("Failed to load overlay settings from localStorage", e);
    }
    return defaultSettings;
};

export const useOverlaySettings = () => {
    const [settings, setSettings] = useState<OverlaySettings>(loadSettings);

    const saveSettings = useCallback((newSettings: OverlaySettings) => {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
        } catch (e) {
            console.error("Failed to save overlay settings to localStorage", e);
        }
    }, []);

    const updateSettings = useCallback((newSettings: Partial<OverlaySettings>) => {
        setSettings(prev => {
            const updated = { ...prev, ...newSettings };
            saveSettings(updated);
            return updated;
        });
    }, [saveSettings]);

    useEffect(() => {
        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === SETTINGS_KEY) {
                setSettings(loadSettings());
            }
        };
        window.addEventListener('storage', handleStorageChange);
        return () => window.removeEventListener('storage', handleStorageChange);
    }, []);


    return [settings, updateSettings] as const;
};
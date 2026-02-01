/**
 * src/lib/intelligence/feedbackRegistry.ts
 * Manages invalid/uneditable suggestions per car.
 */

const LS_KEY = 'ddre.suggestions.invalid';

export interface InvalidEntry {
    token: string;
    reason?: string;
    ts: number;
}

export type InvalidMap = Record<string, InvalidEntry[]>;

const safeLoad = (): InvalidMap => {
    try {
        const raw = globalThis.localStorage?.getItem(LS_KEY);
        if (!raw) return {};
        return JSON.parse(raw);
    } catch {
        return {};
    }
};

const safeSave = (map: InvalidMap) => {
    try {
        globalThis.localStorage?.setItem(LS_KEY, JSON.stringify(map));
    } catch { }
};

export const isInvalidForCar = (carKey: string, token: string): boolean => {
    const map = safeLoad();
    const list = map[carKey] || [];
    return list.some(e => e.token === token);
};

export const addInvalidForCar = (carKey: string, token: string, reason?: string) => {
    const map = safeLoad();
    const list = map[carKey] || [];
    if (!list.some(e => e.token === token)) {
        list.push({ token, reason, ts: Date.now() });
        map[carKey] = list;
        safeSave(map);
    }
};

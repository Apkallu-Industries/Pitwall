/**
 * gameNameNormalizer - Sovereign name cleaning for a Generic Game (Blueprint)
 */
export function gameNameNormalizer(name) {
    if (!name) return '';
    return name
        .replace(/_/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase())
        .trim();
}

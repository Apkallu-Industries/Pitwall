/**
 * lmuNameNormalizer - Sovereign name cleaning for Le Mans Ultimate
 */
export function lmuNameNormalizer(name) {
    if (!name) return '';
    return name
        .replace(/_/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase())
        .trim();
}

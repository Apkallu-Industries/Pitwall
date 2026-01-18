/**
 * pmrNameNormalizer - Sovereign name cleaning for Project Motor Racing
 */
export function pmrNameNormalizer(name) {
    if (!name) return '';
    return name
        .replace(/_/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase())
        .trim();
}

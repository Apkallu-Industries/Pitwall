/**
 * rennsportNameNormalizer - Sovereign name cleaning for Rennsport
 */
export function rennsportNameNormalizer(name) {
    if (!name) return '';
    return name
        .replace(/_/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase())
        .trim();
}

/**
 * aceNameNormalizer - Sovereign name cleaning for Assetto Corsa EVO
 */
export function aceNameNormalizer(name) {
    if (!name) return '';
    return name
        .replace(/_/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase())
        .trim();
}

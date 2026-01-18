/**
 * accNameNormalizer.js
 * 
 * ACC Sovereign utility for name sanitization.
 */

export function normalizeName(name) {
    if (!name || name === 'Unknown Track' || name === 'Unknown Car') return '';

    // ACC already provides fairly clean names, but we apply heuristics for safety
    if (name.includes(' ') && /[A-Z]/.test(name)) return name;

    let formatted = name.replace(/_/g, ' ');
    formatted = formatted.replace(/([a-z])([A-Z])/g, '$1 $2');
    formatted = formatted.replace(/([A-Za-z])([0-9])/g, '$1 $2');
    formatted = formatted.replace(/([0-9])([A-Za-z])/g, '$1 $2');

    return formatted
        .split(' ')
        .filter(word => word.length > 0)
        .map(word => {
            if (word.toUpperCase() === word) return word;
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        })
        .join(' ');
}

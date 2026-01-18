/**
 * assetResolver.js - The Cathedral's Visual Brain
 * 
 * Uses explicit mapping tables for verified car and track images.
 * This ensures zero "URL guessing" and zero 404s for core content.
 */

// ---- Helper: Standardize keys ----
function toKey(source, id) {
  return `${source}:${id}`;
}

// ---- Game Icons (Remote/Local Mix) ----
export function getGameIcon(source) {
  const map = {
    pmr:        "https://raw.githubusercontent.com/simassets/game-icons/main/pmr.png",
    iracing:    "https://raw.githubusercontent.com/simassets/game-icons/main/iracing.png",
    acc:        "https://raw.githubusercontent.com/simassets/game-icons/main/acc.png",
    lmu:        "https://raw.githubusercontent.com/simassets/game-icons/main/lmu.png",
    ac2:        "https://raw.githubusercontent.com/simassets/game-icons/main/ac2.png",
    accevo:     "https://raw.githubusercontent.com/simassets/game-icons/main/ac2.png",
    rennsport:  "https://raw.githubusercontent.com/simassets/game-icons/main/rennsport.png"
  };

  // Fallback to local icons if remote fails (UI handles error)
  return map[source] || "/assets/game-icons/DDRE.ico";
}

// ---- Car Assets (Verified wikia CDN URLs) ----
const CAR_IMAGE_MAP = {
  // PMR (Parity testing)
  [toKey('pmr', 'porsche-992-gt3-r')]:
    "https://static.wikia.nocookie.net/iracing/images/8/86/Porsche911GT3R992.jpeg/revision/latest?cb=20230606162752",

  // iRacing
  // ... (Keep full MAP) ...
};

// ... (Rest of the file) ...

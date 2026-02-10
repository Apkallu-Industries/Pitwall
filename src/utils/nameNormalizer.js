/**
 * nameNormalizer.js
 * 
 * Centralized utility for the Cathedral to sanitize and format 
 * sim-provided strings into human-readable titles.
 */

// iRacing Car ID to Friendly Name Map
const IRACING_CAR_MAP = {
  'acuraarx06gtp': 'Acura ARX-06 GTP',
  'acuransxevo22gt3': 'Acura NSX GT3 EVO 22',
  'stockcars2arcachevy25': 'ARCA Chevrolet SS',
  'stockcars2arcaford25': 'ARCA Ford Mustang',
  'stockcars2arcatoyota25': 'ARCA Toyota Camry',
  'astonmartindbr9': 'Aston Martin DBR9 GT1',
  'amvantagegt3': 'Aston Martin Vantage GT3 EVO',
  'amvantagegt4': 'Aston Martin Vantage GT4',
  'audi90gto': 'Audi 90 GTO',
  'audir18': 'Audi R18',
  'audir8lmsevo2gt3': 'Audi R8 LMS EVO II GT3',
  'audirs3lms': 'Audi RS3 LMS TCR',
  'bmwlmdh': 'BMW M Hybrid V8',
  'bmwm4gt3': 'BMW M4 GT3',
  'bmwm4evogt4': 'BMW M4 G82 GT4',
  'bmwm4gt4': 'BMW M4 F82 GT4 - 2018',
  'bmwm8gte': 'BMW M8 GTE',
  'bmwrn2csr': 'BMW M2 CSR',
  'cadillacctsvr': 'Cadillac CTS-V Racecar',
  'cadillacvseriesgtp': 'Cadillac V-Series.R GTP',
  'c6r': 'Chevrolet Corvette C6.R GT1',
  'c7vettedp': 'Chevrolet Corvette C7 Daytona Prototype',
  'c8rvettegte': 'Chevrolet Corvette C8.R GTE',
  'chevycorvettez06rgt3': 'Chevrolet Corvette Z06 GT3.R',
  'dallaraf3': 'Dallara F3',
  'dallarair01': 'Dallara iR-01',
  'dallarail15': 'Dallara IL-15 (INDY NXT)',
  'dallarair18': 'Dallara IR18',
  'dallarap217': 'Dallara P217',
  'formulair04': 'FIA F4',
  'ferrari296challenge': 'Ferrari 296 Challenge',
  'ferrari296gt3': 'Ferrari 296 GT3',
  'ferrari488gte': 'Ferrari 488 GTE',
  'ferrarievogt3': 'Ferrari 488 GT3 Evo 2020',
  'ferrari499p': 'Ferrari 499P',
  'fordgtgt3': 'Ford GT GT3',
  'fordgt2017': 'Ford GTE',
  'fr500s': 'Ford Mustang FR500S',
  'fordmustanggt3': 'Ford Mustang GT3',
  'fordmustanggt4': 'Ford Mustang GT4',
  'mx5mx52016': 'Global Mazda MX-5 Cup',
  'hondacivictyper': 'Honda Civic Type R TCR',
  'hyundaielantracn7': 'Hyundai Elantra N TCR',
  'hyundaivelostern': 'Hyundai Veloster N TCR',
  'indypropm18': 'Indy Pro 2000 PM-18',
  'lamborghinievogt3': 'Lamborghini Huracán GT3 EVO',
  'ligierjsp320': 'Ligier JS P320',
  'mclaren570sgt4': 'McLaren 570S GT4',
  'mclaren720sgt3': 'McLaren 720S GT3 EVO',
  'mclarenmp4': 'McLaren MP4-12C GT3',
  'mclarenmp430': 'McLaren MP4-30',
  'mercedesamgevogt3': 'Mercedes-AMG GT3 2020',
  'mercedesamggt4': 'Mercedes-AMG GT4',
  'mercedesw12': 'Mercedes-AMG W12 E Performance',
  'mercedesw13': 'Mercedes-AMG W13 E Performance',
  'porsche718gt4': 'Porsche 718 Cayman GT4 Clubsport MR',
  'porsche992cup': 'Porsche 911 GT3 Cup (992)',
  'porsche992rgt3': 'Porsche 911 GT3 R (992)',
  'porsche991rsr': 'Porsche 911 RSR',
  'porsche919': 'Porsche 919',
  'porsche963gtp': 'Porsche 963 GTP',
  'porschemissionr': 'Porsche Mission R',
  'radicalsr10': 'Radical SR10',
  'radicalsr8': 'Radical SR8',
  'raygr22': 'Ray FF1600',
  'renaultcliocup': 'Renault Clio',
  'toyotagr86': 'Toyota GR86',
};

export function normalizeName(name) {
  if (!name || name === 'Unknown Track' || name === 'Unknown Car') return '';
  
  // Normalize key for map lookup (lowercase, no spaces/separators)
  const normalizedKey = name.toLowerCase().replace(/[ \-_\\\/]/g, '');
  if (IRACING_CAR_MAP[normalizedKey]) return IRACING_CAR_MAP[normalizedKey];

  // If it already looks like a formatted name (has spaces and mixed case), return it
  if (name.includes(' ') && /[A-Z]/.test(name)) return name;
  
  // Default heuristic-based formatting
  let formatted = name.replace(/_/g, ' ');
  
  // Insert spaces before capital letters: WordCase -> Word Case
  formatted = formatted.replace(/([a-z])([A-Z])/g, '$1 $2');
  
  // Insert spaces before/after numbers: GT3992 -> GT3 992
  formatted = formatted.replace(/([A-Za-z])([0-9])/g, '$1 $2');
  formatted = formatted.replace(/([0-9])([A-Za-z])/g, '$1 $2');
  
  formatted = formatted.replace(/^legacy\s+/i, '');
  
  return formatted
    .split(' ')
    .filter(word => word.length > 0)
    .map(word => {
       // If word is special (all caps, or already capitalized), keep it or fix case
       if (word.toUpperCase() === word) return word;
       return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export default normalizeName;

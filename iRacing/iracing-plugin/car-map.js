// iracing-plugin/car-map.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
export const CUSTOM_CAR_MAP_PATH = path.join(__dirname, 'car-map-custom.json');

const DEFAULT_CAR_PATH_TO_NAME_MAP = {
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
  'dirtlatemodel350': 'Limited Dirt Late Model',
  'dirtlatemodel358': 'Pro Dirt Late Model',
  'dirtlatemodel438': 'Super Dirt Late Model',
  'dirtmicrosprintnonwinged': 'Dirt Micro Sprint Car - Non-Winged',
  'dirtmicrosprintwinged': 'Dirt Micro Sprint Car - Winged',
  'dirtmidget': 'Dirt Midget',
  'dirtministock': 'Dirt Mini Stock',
  'dirtmodified358': 'Dirt 358 Modified',
  'dirtmodifiedbigblock': 'Dirt Big Block Modified',
  'dirtsprintnonwinged360': 'Dirt Sprint Car Non-Winged - 360',
  'dirtsprintnonwinged410': 'Dirt Sprint Car Non-Winged - 410',
  'dirtsprintwinged305': 'Dirt Sprint Car - 305',
  'dirtsprintwinged360': 'Dirt Sprint Car - 360',
  'dirtsprintwinged410': 'Dirt Sprint Car - 410',
  'dirtstreetstock': 'Dirt Street Stock',
  'dirtumpmod': 'Dirt UMP Modified',
  'formulair04': 'FIA F4',
  'ferrari296challenge': 'Ferrari 296 Challenge',
  'ferrari296gt3': 'Ferrari 296 GT3',
  'ferrari488gte': 'Ferrari 488 GTE',
  'ferrarievogt3': 'Ferrari 488 GT3 Evo 2020',
  'ferrari499p': 'Ferrari 499P',
  'fordfiestarswrc': 'Ford Fiesta RS WRC',
  'fordgt': 'Ford GT GT2',
  'fordgtgt3': 'Ford GT GT3',
  'fordgt2017': 'Ford GTE',
  'fr500s': 'Ford Mustang FR500S',
  'fordmustanggt3': 'Ford Mustang GT3',
  'fordmustanggt4': 'Ford Mustang GT4',
  'formularenault20': 'Formula Renault 2.0',
  'formularenault35': 'Formula Renault 3.5',
  'formulavee': 'Formula Vee',
  'mx5mx52016': 'Global Mazda MX-5 Cup',
  'hondacivictyper': 'Honda Civic Type R TCR',
  'hpdarx01c': 'HPD ARX-01c',
  'hyundaielantracn7': 'Hyundai Elantra N TCR',
  'hyundaivelostern': 'Hyundai Veloster N TCR',
  'indypropm18': 'Indy Pro 2000 PM-18',
  'kiaoptima': 'Kia Optima',
  'lamborghinievogt3': 'Lamborghini Huracán GT3 EVO',
  'latemodel2023': 'Late Model Stock',
  'legendsford34c': "Legends Ford '34 Coupe",
  'legendsford34crookie': "Legends Ford '34 Coupe - Rookie",
  'ligierjsp320': 'Ligier JS P320',
  'lotus49': 'Lotus 49',
  'lotus79': 'Lotus 79',
  'protruckspro2lite': 'Lucas Oil Off Road Pro 2 Lite',
  'protruckspro2truck': 'Lucas Oil Off Road Pro 2 Truck',
  'protruckspro4truck': 'Lucas Oil Off Road Pro 4 Truck',
  'mclaren570sgt4': 'McLaren 570S GT4',
  'mclaren720sgt3': 'McLaren 720S GT3 EVO',
  'mclarenmp4': 'McLaren MP4-12C GT3',
  'mclarenmp430': 'McLaren MP4-30',
  'mercedesamgevogt3': 'Mercedes-AMG GT3 2020',
  'mercedesamggt4': 'Mercedes-AMG GT4',
  'mercedesw12': 'Mercedes-AMG W12 E Performance',
  'mercedesw13': 'Mercedes-AMG W13 E Performance',
  'ministock': 'Mini Stock',
  'skmodified': 'Modified - SK',
  'stockcarscamarozl12018': 'NASCAR Cup Series Chevrolet Camaro ZL1',
  'stockcarsfordmustang2019': 'NASCAR Cup Series Ford Mustang',
  'stockcarstoyotacamry': 'NASCAR Cup Series Toyota Camry',
  'stockcarscamarozl12022': 'NASCAR Cup Series Next Gen Chevrolet Camaro ZL1',
  'stockcarsfordmustang2022': 'NASCAR Cup Series Next Gen Ford Mustang',
  'stockcarstoyotacamry2022': 'NASCAR Cup Series Next Gen Toyota Camry',
  'stockcarschevymontecarlo03': 'NASCAR Gen 4 Chevrolet Monte Carlo - 2003',
  'stockcarsfordtaurus03': 'NASCAR Gen 4 Ford Taurus - 2003',
  'stockcarsbuicklesabre87': 'NASCAR Legends Buick LeSabre - 1987',
  'stockcarschevymontecarlo87': 'NASCAR Legends Chevrolet Monte Carlo - 1987',
  'stockcarsfordthunderbird87': 'NASCAR Legends Ford Thunderbird - 1987',
  'stockcarspontiacgrandprix87': 'NASCAR Legends Pontiac Grand Prix - 1987',
  'truckssilverado2019': 'NASCAR Truck Chevrolet Silverado',
  'trucksfordf150': 'NASCAR Truck Ford F150',
  'truckstoyotatundra2022': 'NASCAR Truck Toyota Tundra TRD Pro',
  'skmodifiedtour': 'NASCAR Whelen Tour Modified',
  'stockcars2camaro2019': 'NASCAR Xfinity Chevrolet Camaro',
  'stockcars2mustang2019': 'NASCAR Xfinity Ford Mustang',
  'stockcars2supra2019': 'NASCAR Xfinity Toyota Supra',
  'nissangtpzxt': 'Nissan GTP ZXT',
  'solstice': 'Pontiac Solstice',
  'solsticerookie': 'Pontiac Solstice - Rookie',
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
  'rufrt12rawd': 'Ruf RT 12R AWD',
  'rufrt12rtrackcspec': 'Ruf RT 12R C-Spec',
  'rufrt12rrwd': 'Ruf RT 12R RWD',
  'rufrt12rtrack': 'Ruf RT 12R Track',
  'specracer': 'SCCA Spec Racer Ford',
  'silvercrown': 'Silver Crown',
  'rt2000': 'Skip Barber Formula 2000',
  'sprint': 'Sprint Car',
  'stockcarbrasilcorolla': 'Stock Car Pro Series Toyota Corolla',
  'stockcarbrasilcruze': 'Stock Car Pro Series Chevrolet Cruze',
  'streetstock': 'Street Stock',
  'streetstockstreetstock2': 'Street Stock - Casino',
  'streetstockstreetstock3': 'Street Stock - Eagle',
  'subaruwrxsti': 'Subaru WRX STI',
  'superformulasf23honda': 'Super Formula SF23 - Honda',
  'superformulasf23toyota': 'Super Formula SF23 - Toyota',
  'superformulalights324': 'Super Formula Lights',
  'superlatemodel': 'Super Late Model',
  'v8supercarsfordmustanggt': 'Supercars Ford Mustang GT',
  'supercarsfordmustanggen3': 'Supercars Ford Mustang Gen 3',
  'v8supercarsholden2019': 'Supercars Holden ZB Commodore',
  'toyotagr86': 'Toyota GR86',
  'usf2000usf17': 'USF 2000',
  'vwbeetlegrc': 'VW Beetle',
  'vwbeetlegrclite': 'VW Beetle Lite',
  'jettatdi': 'VW Jetta TDI Cup',
  'williamsfw31': 'Williams FW31',
  'audir8gt3': '[Legacy] Audi R8 LMS GT3',
  'stockcars2chevy': '[Legacy] ARCA Menards Chevrolet Impala',
  'bmwz4gt3': '[Legacy] BMW Z4 GT3',
  'dallaradw12': '[Legacy] Dallara DW12',
  'dallara': '[Legacy] Dallara IR-05',
  'ferrari488gt3': '[Legacy] Ferrari 488 GT3',
  'stockcars2chevygen4cup': '[Legacy] Gen 4 Cup',
  'mx5cup': '[Legacy] Mazda MX-5 Cup - 2010',
  'mx5roadster': '[Legacy] Mazda MX-5 Roadster - 2010',
  'mercedesamggt3': '[Legacy] Mercedes-AMG GT3',
  'stockcarsimpala': '[Legacy] NASCAR Cup Chevrolet Impala COT - 2009',
  'stockcarschevyss': '[Legacy] NASCAR Cup Chevrolet SS - 2013',
  'stockcarsfordfusion': '[Legacy] NASCAR Cup Ford Fusion - 2016',
  'stockcars2chevycot': '[Legacy] NASCAR Nationwide Chevrolet Impala - 2012',
  'truckssilverado': '[Legacy] NASCAR Truck Chevrolet Silverado - 2008',
  'stockcars2nwcamaro2014': '[Legacy] NASCAR Xfinity Chevrolet Camaro - 2014',
  'stockcars2nwford2013': '[Legacy] NASCAR Xfinity Ford Mustang - 2016',
  'stockcars2camry2015': '[Legacy] NASCAR Xfinity Toyota Camry - 2015',
  'porsche911cup': '[Legacy] Porsche 911 GT3 Cup (991)',
  'porsche911rgt3': '[Legacy] Porsche 911 GT3 R',
  'formulamazda': '[Legacy] Pro Mazda',
  'rileydp': '[Legacy] Riley MkXX Daytona Prototype - 2008',
  'fordv8sc': '[Legacy] V8 Supercar Ford Falcon - 2009',
  'v8supercarsford2014': '[Legacy] V8 Supercar Ford FG Falcon - 2014',
  'v8supercarsholden2014': '[Legacy] V8 Supercar Holden VF Commodore - 2014',
};
export let CAR_PATH_TO_NAME_MAP = { ...DEFAULT_CAR_PATH_TO_NAME_MAP };

export async function loadAndMergeCustomCarMap() {
    try {
        const customMapContent = await fs.readFileSync(CUSTOM_CAR_MAP_PATH, 'utf-8');
        const customMap = JSON.parse(customMapContent);
        CAR_PATH_TO_NAME_MAP = { ...DEFAULT_CAR_PATH_TO_NAME_MAP, ...customMap };
        console.log(`Successfully loaded and merged ${Object.keys(customMap).length} custom car mappings.`);
        console.log(`[CarMap] Total loaded entries: ${Object.keys(CAR_PATH_TO_NAME_MAP).length}`);
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.log('No custom car map found. Using defaults.');
            CAR_PATH_TO_NAME_MAP = { ...DEFAULT_CAR_PATH_TO_NAME_MAP };
        } else {
            console.error('Error loading custom car map:', error);
            CAR_PATH_TO_NAME_MAP = { ...DEFAULT_CAR_PATH_TO_NAME_MAP };
        }
    }
}

export function findCarNameByPath(carPath) {
    if (!carPath || typeof carPath !== 'string') return null;

    // Normalize the entire path by making it lowercase and removing path separators.
    const normalizedKey = carPath.toLowerCase().replace(/[\\/]/g, '');

    const match = CAR_PATH_TO_NAME_MAP[normalizedKey];
    if (match) {
        return match;
    }
    
    console.warn(`[CarMap] No match for carPath: "${carPath}" (normalized key: "${normalizedKey}")`);
    
    // Fallback to a prettified version of the last folder name.
    const carFolder = carPath.split(/[\\/]/).pop();
    if (!carFolder) return carPath; // return original path if split fails
    const fallbackName = carFolder.replace(/_/g, ' ').split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

    return fallbackName;
}

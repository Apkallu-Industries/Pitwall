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
  [toKey('iracing', 'legacy-dallara-dw12')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Dallara.png/revision/latest?cb=20200522204606",
  [toKey('iracing', 'legacy-mazda-mx-5-cup-2010')]:
    "https://static.wikia.nocookie.net/iracing/images/c/cf/Picture103.png/revision/latest?cb=20171201223604",
  [toKey('iracing', 'legacy-mazda-mx-5-cup-roadster-2010')]:
    "https://static.wikia.nocookie.net/iracing/images/c/cf/Picture103.png/revision/latest?cb=20171201223604",
  [toKey('iracing', 'legacy-nascar-truck-series-chevrolet-silverado-2008')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ab/Chevrolet20022009.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'bmw-m2-csr')]:
    "https://static.wikia.nocookie.net/iracing/images/3/3b/BMW_logo_%28gray%29.png/revision/latest?cb=20230921150908",
  [toKey('iracing', 'cadillac-cts-v-racecar')]:
    "https://static.wikia.nocookie.net/iracing/images/d/d5/Cadillac2010.png/revision/latest?cb=20250412035441",
  [toKey('iracing', 'dirt-legends-ford-34-coupe')]:
    "https://static.wikia.nocookie.net/iracing/images/f/fd/Picture2-1548449362.png/revision/latest?cb=20190125204922",
  [toKey('iracing', 'dirt-micro-sprint-car-non-winged')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-micro-sprint-car-winged')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-mini-stock')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a1/Picture14.PNG/revision/latest?cb=20190729151317",
  [toKey('iracing', 'dirt-outlaw-micro-sprint-car-non-winged')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-outlaw-micro-sprint-car-winged')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-street-stock')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a1/Picture14.PNG/revision/latest?cb=20190729151317",
  [toKey('iracing', 'dirt-ump-modified')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'global-mazda-mx-5-cup')]:
    "https://static.wikia.nocookie.net/iracing/images/9/9f/Mazdalogo20162018.png/revision/latest?cb=20250411191709",
  [toKey('iracing', 'kia-optima-gx')]:
    "https://static.wikia.nocookie.net/iracing/images/9/95/Kia5logo.png/revision/latest?cb=20250411214137",
  [toKey('iracing', 'legends-ford-34-coupe')]:
    "https://static.wikia.nocookie.net/iracing/images/f/fd/Picture2-1548449362.png/revision/latest?cb=20190125204922",
  [toKey('iracing', 'legends-ford-34-coupe-rookie')]:
    "https://static.wikia.nocookie.net/iracing/images/f/fd/Picture2-1548449362.png/revision/latest?cb=20190125204922",
  [toKey('iracing', 'ligier-fia-cross-car')]:
    "https://static.wikia.nocookie.net/iracing/images/2/27/327312597_1385846868826629_4008264908554562290_n.jpg/revision/latest?cb=20230606165411",
  [toKey('iracing', 'mini-stock')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a1/Picture14.PNG/revision/latest?cb=20190729151317",
  [toKey('iracing', 'pontiac-solstice')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4b/Pontiac20052010.png/revision/latest?cb=20250412025929",
  [toKey('iracing', 'pontiac-solstice-rookie')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4b/Pontiac20052010.png/revision/latest?cb=20250412025929",
  [toKey('iracing', 'pro-2-lite')]:
    "https://static.wikia.nocookie.net/iracing/images/c/cc/Picture3-1567716854.png/revision/latest?cb=20190905205415",
  [toKey('iracing', 'radical-sr8-v8')]:
    "https://static.wikia.nocookie.net/iracing/images/1/1a/Radical19972016.png/revision/latest?cb=20250412015308",
  [toKey('iracing', 'ray-race-cars-formula-ford-1600')]:
    "https://static.wikia.nocookie.net/iracing/images/4/43/Screenshot_2023-01-24_104047.png/revision/latest?cb=20230124164721",
  [toKey('iracing', 'scca-spec-racer-ford')]:
    "https://static.wikia.nocookie.net/iracing/images/8/8e/Sports_Car_Club_of_America_logo.svg.png/revision/latest/scale-to-width-down/1200?cb=20230815224549",
  [toKey('iracing', 'scca-spec-racer-ford-mkii')]:
    "https://static.wikia.nocookie.net/iracing/images/8/8e/Sports_Car_Club_of_America_logo.svg.png/revision/latest/scale-to-width-down/1200?cb=20230815224549",
  [toKey('iracing', 'sheane-formula-sheane-vee')]:
    "https://static.wikia.nocookie.net/iracing/images/5/5a/Formulasheane.png/revision/latest?cb=20250411181432",
  [toKey('iracing', 'street-stock-panther-c1')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e2/Picture182.png/revision/latest?cb=20171202162325",
  [toKey('iracing', 'toyota-gr86-cup')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b4/Toyota.PNG/revision/latest?cb=20210226190255",
  [toKey('iracing', 'volkswagen-beetle-grc')]:
    "https://static.wikia.nocookie.net/iracing/images/9/91/Volkswagen20132018.png/revision/latest?cb=20250412031321",
  [toKey('iracing', 'volkswagen-beetle-lite')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ed/Volkswagen.PNG/revision/latest?cb=20210226190025",
  [toKey('iracing', 'volkswagen-jetta-tdi-cup')]:
    "https://static.wikia.nocookie.net/iracing/images/3/3f/Volkswagen20012012.png/revision/latest?cb=20250412031322",
  [toKey('iracing', 'legacy-audi-r8-lms-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/9/93/Audi20102016.png/revision/latest?cb=20250411221409",
  [toKey('iracing', 'legacy-bmw-m4-f82-gt4-2018')]:
    "https://static.wikia.nocookie.net/iracing/images/8/89/BMW19982019.png/revision/latest?cb=20250411222259",
  [toKey('iracing', 'legacy-bmw-z4-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/8/89/BMW19982019.png/revision/latest?cb=20250411222259",
  [toKey('iracing', 'legacy-chevrolet-corvette-c7-daytona-prototype')]:
    "https://static.wikia.nocookie.net/iracing/images/d/de/Corvette20142019logo.png/revision/latest?cb=20250810165915",
  [toKey('iracing', 'legacy-dallara-ir-05')]:
    "https://static.wikia.nocookie.net/iracing/images/2/2c/Dallaraoldlogo2004.png/revision/latest?cb=20250411185436",
  [toKey('iracing', 'legacy-ferrari-488-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/9/93/Picture73.png/revision/latest?cb=20171201180310",
  [toKey('iracing', 'legacy-ferrari-488-gt3-evo')]:
    "https://static.wikia.nocookie.net/iracing/images/9/93/Picture73.png/revision/latest?cb=20171201180310",
  [toKey('iracing', 'legacy-ford-falcon-fg-v8-2014')]:
    "https://static.wikia.nocookie.net/iracing/images/2/28/Picture77.png/revision/latest?cb=20171201180632",
  [toKey('iracing', 'legacy-ford-falcon-v8-supercar-2009')]:
    "https://static.wikia.nocookie.net/iracing/images/3/3d/Screenshot_2024-09-06_142657.png/revision/latest?cb=20240906182827",
  [toKey('iracing', 'legacy-ford-mustang-gt-v8')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ec/Screenshot_2023-08-16_164707.png/revision/latest?cb=20230816214807",
  [toKey('iracing', 'legacy-holden-commodore-vf-v8-2014')]:
    "https://static.wikia.nocookie.net/iracing/images/c/c6/Holden4.png/revision/latest?cb=20250411214953",
  [toKey('iracing', 'legacy-holden-commodore-zb-v8')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e4/Holden6.png/revision/latest?cb=20250411214952",
  [toKey('iracing', 'legacy-honda-hpd-arx-01c')]:
    "https://static.wikia.nocookie.net/iracing/images/2/2e/Honda20012023.png/revision/latest?cb=20250412003510",
  [toKey('iracing', 'legacy-mclaren-mp4-12c-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4c/Picture106.png/revision/latest?cb=20171201223959",
  [toKey('iracing', 'legacy-mercedes-benz-amg-gt3-2016')]:
    "https://static.wikia.nocookie.net/iracing/images/4/49/Mercedesbenzlogo6.png/revision/latest?cb=20250412013535",
  [toKey('iracing', 'legacy-nascar-arca-menards-chevrolet-impala')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ab/Chevrolet20022009.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'legacy-nascar-chevrolet-impala-gen-4-cup')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ab/Chevrolet20022009.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'legacy-nascar-monster-energy-cup-chevrolet-ss-2013')]:
    "https://static.wikia.nocookie.net/iracing/images/2/21/Chevrolet20102013.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'legacy-nascar-monster-energy-cup-ford-fusion-2016')]:
    "https://static.wikia.nocookie.net/iracing/images/8/8b/B94e15fab2e198cfd72c47818f2ac33e.jpg/revision/latest?cb=20200516231734",
  [toKey('iracing', 'legacy-nascar-nationwide-chevrolet-impala-2012')]:
    "https://static.wikia.nocookie.net/iracing/images/2/21/Chevrolet20102013.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'legacy-nascar-sprint-cup-chevrolet-impala-cot-2009')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ab/Chevrolet20022009.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'legacy-nascar-xfinity-chevrolet-camaro-2014')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f9/Screenshot_2023-08-15_215936.png/revision/latest?cb=20230816030032",
  [toKey('iracing', 'legacy-nascar-xfinity-toyota-camry-2015')]:
    "https://static.wikia.nocookie.net/iracing/images/6/67/Toyota20142020.png/revision/latest?cb=20250411205616",
  [toKey('iracing', 'legacy-nascar-xfinity-ford-mustang-2016')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f9/Screenshot_2023-08-15_215936.png/revision/latest?cb=20230816030032",
  [toKey('iracing', 'legacy-porsche-911-gt3-cup-991')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'legacy-porsche-911-gt3-cup-992-1')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'legacy-porsche-911-gt3-r')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'legacy-pro-mazda')]:
    "https://static.wikia.nocookie.net/iracing/images/c/cc/Picture160.png/revision/latest?cb=20171202160152",
  [toKey('iracing', 'legacy-riley-mkxx-daytona-prototype-2008')]:
    "https://static.wikia.nocookie.net/iracing/images/1/1b/Picture164.png/revision/latest?cb=20171202160514",
  [toKey('iracing', 'acura-arx-06-lmdh-gtp')]:
    "https://static.wikia.nocookie.net/iracing/images/9/9a/Acura_logo.svg_%282%29.png/revision/latest/scale-to-width-down/1200?cb=20230218183804",
  [toKey('iracing', 'acura-nsx-gt3-evo-22')]:
    "https://static.wikia.nocookie.net/iracing/images/9/9a/Acura_logo.svg_%282%29.png/revision/latest/scale-to-width-down/1200?cb=20230218183804",
  [toKey('iracing', 'arca-chevrolet-ss')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f3/Chevrolet2025logopresent.png/revision/latest?cb=20250411193536",
  [toKey('iracing', 'arca-ford-mustang')]:
    "https://static.wikia.nocookie.net/iracing/images/9/9a/Fordnewpresentlogo.png/revision/latest/scale-to-width-down/1200?cb=20230921164214",
  [toKey('iracing', 'arca-toyota-camry')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b4/Toyota.PNG/revision/latest?cb=20210226190255",
  [toKey('iracing', 'aston-martin-dbr9-gt1')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b8/AM6.png/revision/latest?cb=20250411224326",
  [toKey('iracing', 'aston-martin-vantage-gt3-evo')]:
    "https://static.wikia.nocookie.net/iracing/images/4/48/AM7.png/revision/latest?cb=20250411224325",
  [toKey('iracing', 'aston-martin-vantage-gt4')]:
    "https://static.wikia.nocookie.net/iracing/images/4/48/AM7.png/revision/latest?cb=20250411224325",
  [toKey('iracing', 'audi-90-gto')]:
    "https://static.wikia.nocookie.net/iracing/images/6/6c/Audi19791995.png/revision/latest?cb=20250411221409",
  [toKey('iracing', 'audi-r8-lms-evo-ii-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ad/Audi2017present.png/revision/latest?cb=20250411221407",
  [toKey('iracing', 'audi-r18-e-tron-quattro')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ad/Audi2017present.png/revision/latest?cb=20250411221407",
  [toKey('iracing', 'audi-rs3-lms-tcr')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ad/Audi2017present.png/revision/latest?cb=20250411221407",
  [toKey('iracing', 'bmw-m-hybrid-v8-lmdh-gtp')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b9/Bmw-logo-2020-grey.png/revision/latest?cb=20201025024626",
  [toKey('iracing', 'bmw-m4-evo-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b9/Bmw-logo-2020-grey.png/revision/latest?cb=20201025024626",
  [toKey('iracing', 'bmw-m4-g82-gt4-evo')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b9/Bmw-logo-2020-grey.png/revision/latest?cb=20201025024626",
  [toKey('iracing', 'bmw-m8-gte')]:
    "https://static.wikia.nocookie.net/iracing/images/8/89/BMW19982019.png/revision/latest?cb=20250411222259",
  [toKey('iracing', 'cadillac-v-series-r-lmdh-gtp')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b1/Cadillac-Logo-500x281.png/revision/latest?cb=20230224205710",
  [toKey('iracing', 'cars-late-model-stock')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a1/Picture14.PNG/revision/latest?cb=20190729151317",
  [toKey('iracing', 'chevrolet-camaro-zl1-v8-gen-3')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a9/Screenshot_2023-08-16_164730.png/revision/latest?cb=20230816214806",
  [toKey('iracing', 'chevrolet-corvette-c6-r-gt1')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ab/Chevrolet20022009.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'chevrolet-corvette-c8-r-gte')]:
    "https://static.wikia.nocookie.net/iracing/images/7/7c/Corvette2020presentlogo.png/revision/latest?cb=20250810165914",
  [toKey('iracing', 'chevrolet-corvette-z06-gt3-r')]:
    "https://static.wikia.nocookie.net/iracing/images/7/7c/Corvette2020presentlogo.png/revision/latest?cb=20250810165914",
  [toKey('iracing', 'chevrolet-cruze-scb')]:
    "https://static.wikia.nocookie.net/iracing/images/6/68/General_Motors_%28logo_with_wordmark%2C_horizontal%29.png/revision/latest/scale-to-width-down/1200?cb=20230921165449",
  [toKey('iracing', 'chevrolet-monte-carlo-ss')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ab/Chevrolet20022009.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'dallara-324-super-formula-lights')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Dallara.png/revision/latest?cb=20200522204606",
  [toKey('iracing', 'dallara-f312-f3')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Dallara.png/revision/latest?cb=20200522204606",
  [toKey('iracing', 'dallara-il-15')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Dallara.png/revision/latest?cb=20200522204606",
  [toKey('iracing', 'dallara-ir-01')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Dallara.png/revision/latest?cb=20200522204606",
  [toKey('iracing', 'dallara-ir18')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Dallara.png/revision/latest?cb=20200522204606",
  [toKey('iracing', 'dallara-p217-lmp2')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Dallara.png/revision/latest?cb=20200522204606",
  [toKey('iracing', 'dirt-305-sprint-car')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-360-sprint-car')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-big-block-modified')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b7/Picture203.png/revision/latest?cb=20171205213347",
  [toKey('iracing', 'dirt-limited-late-model')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-midget')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b7/Picture203.png/revision/latest?cb=20171205213347",
  [toKey('iracing', 'dirt-pro-late-model')]:
    "https://static.wikia.nocookie.net/iracing/images/b/be/Picture63.png/revision/latest?cb=20171201173142",
  [toKey('iracing', 'dirt-358-modified')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b7/Picture203.png/revision/latest?cb=20171205213347",
  [toKey('iracing', 'ferrari-296-challenge')]:
    "https://static.wikia.nocookie.net/iracing/images/1/10/Picture8-1564411194.png/revision/latest?cb=20190729143955",
  [toKey('iracing', 'ferrari-296-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/1/10/Picture8-1564411194.png/revision/latest?cb=20190729143955",
  [toKey('iracing', 'ferrari-488-gte')]:
    "https://static.wikia.nocookie.net/iracing/images/9/93/Picture73.png/revision/latest?cb=20171201180310",
  [toKey('iracing', 'ferrari-499p-lmdh-gtp')]:
    "https://static.wikia.nocookie.net/iracing/images/1/10/Picture8-1564411194.png/revision/latest?cb=20190729143955",
  [toKey('iracing', 'ford-fiesta-st-grc')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ea/Picture4-0.png/revision/latest?cb=20180528015413",
  [toKey('iracing', 'ford-gt-gt2-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/1/1c/Fiagt3europeanlogo20062012.png/revision/latest?cb=20250119151723",
  [toKey('iracing', 'ford-gt-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/1/1c/Fiagt3europeanlogo20062012.png/revision/latest?cb=20250119151723",
  [toKey('iracing', 'ford-gt-gte')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e3/Picture81.png/revision/latest?cb=20171201181746",
  [toKey('iracing', 'ford-mustang-fr500s')]:
    "https://static.wikia.nocookie.net/iracing/images/9/98/Fordmustangracingchallenge.png/revision/latest/scale-to-width-down/1200?cb=20250413010746",
  [toKey('iracing', 'ford-mustang-gt-v8-gen-3')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a9/Screenshot_2023-08-16_164730.png/revision/latest?cb=20230816214806",
  [toKey('iracing', 'ford-mustang-gt3')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ae/Screenshot_2024-06-04_155406.png/revision/latest/scale-to-width-down/1200?cb=20240604195440",
  [toKey('iracing', 'ford-mustang-gt4')]:
    "https://static.wikia.nocookie.net/iracing/images/5/5d/GT4europe2024.png/revision/latest?cb=20250412192807",
  [toKey('iracing', 'formula-renault-2-0')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e4/Renaultlogo2016.png/revision/latest?cb=20250411202711",
  [toKey('iracing', 'formula-renault-3-5')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e4/Renaultlogo2016.png/revision/latest?cb=20250411202711",
  [toKey('iracing', 'fury-race-cars-srx')]:
    "https://static.wikia.nocookie.net/iracing/images/6/6e/Screenshot_2024-03-05_182115.png/revision/latest?cb=20240305232543",
  [toKey('iracing', 'honda-civic-type-r-tcr')]:
    "https://static.wikia.nocookie.net/iracing/images/2/2e/Honda20012023.png/revision/latest?cb=20250412003510",
  [toKey('iracing', 'honda-sf23-super-formula')]:
    "https://static.wikia.nocookie.net/iracing/images/2/2e/Honda20012023.png/revision/latest?cb=20250412003510",
  [toKey('iracing', 'hyundai-elantra-cn7-tcr')]:
    "https://static.wikia.nocookie.net/iracing/images/d/dd/Hyundai_Motor_Company_logo.svg.png/revision/latest/scale-to-width-down/1200?cb=20211203231901",
  [toKey('iracing', 'hyundai-veloster-n-tcr')]:
    "https://static.wikia.nocookie.net/iracing/images/d/dd/Hyundai_Motor_Company_logo.svg.png/revision/latest/scale-to-width-down/1200?cb=20211203231901",
  [toKey('iracing', 'lamborghini-huracan-gt3-evo')]:
    "https://static.wikia.nocookie.net/iracing/images/d/de/Lamborghini-logo-1000x1100.png/revision/latest?cb=20201208162237",
  [toKey('iracing', 'ligier-js-p320-lmp3')]:
    "https://static.wikia.nocookie.net/iracing/images/2/27/327312597_1385846868826629_4008264908554562290_n.jpg/revision/latest?cb=20230606165411",
  [toKey('iracing', 'lotus-49')]:
    "https://static.wikia.nocookie.net/iracing/images/6/64/Screenshot_2024-03-15_174425.png/revision/latest?cb=20240315215101",
  [toKey('iracing', 'lotus-79')]:
    "https://static.wikia.nocookie.net/iracing/images/6/64/Screenshot_2024-03-15_174425.png/revision/latest?cb=20240315215101",
  [toKey('iracing', 'mclaren-570s-gt4')]:
    "https://static.wikia.nocookie.net/iracing/images/6/62/Capture-1591299464.JPG/revision/latest?cb=20200604193744",
  [toKey('iracing', 'mclaren-720s-gt3-evo')]:
    "https://static.wikia.nocookie.net/iracing/images/2/28/McLaren_720S_GT3_Evo_3.jpg/revision/latest/scale-to-width-down/1200?cb=20240909152232",
  [toKey('iracing', 'mclaren-mp4-30')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4c/Picture106.png/revision/latest?cb=20171201223959",
  [toKey('iracing', 'mercedes-benz-amg-f1-w12-e-performance')]:
    "https://static.wikia.nocookie.net/iracing/images/4/49/Mercedesbenzlogo6.png/revision/latest?cb=20250412013535",
  [toKey('iracing', 'mercedes-benz-amg-f1-w13-e-performance')]:
    "https://static.wikia.nocookie.net/iracing/images/4/49/Mercedesbenzlogo6.png/revision/latest?cb=20250412013535",
  [toKey('iracing', 'mercedes-benz-amg-gt3-2020')]:
    "https://static.wikia.nocookie.net/iracing/images/4/49/Mercedesbenzlogo6.png/revision/latest?cb=20250412013535",
  [toKey('iracing', 'mercedes-benz-amg-gt4')]:
    "https://static.wikia.nocookie.net/iracing/images/4/49/Mercedesbenzlogo6.png/revision/latest?cb=20250412013535",
  [toKey('iracing', 'modified-nascar-whelen-tour')]:
    "https://static.wikia.nocookie.net/iracing/images/7/79/Furylogo2016.png/revision/latest/scale-to-width-down/1200?cb=20250413010907",
  [toKey('iracing', 'modified-sk')]:
    "https://static.wikia.nocookie.net/iracing/images/7/79/Furylogo2016.png/revision/latest/scale-to-width-down/1200?cb=20250413010907",
  [toKey('iracing', 'nissan-gtp-zx-t')]:
    "https://static.wikia.nocookie.net/iracing/images/5/5f/Screenshot_2024-03-15_174512.png/revision/latest?cb=20240315215101",
  [toKey('iracing', 'nascar-buick-lesabre-gen-3-1987')]:
    "https://static.wikia.nocookie.net/iracing/images/1/11/Screenshot_2024-03-15_174745.png/revision/latest?cb=20240315215101",
  [toKey('iracing', 'nascar-camping-world-chevrolet-silverado-2015')]:
    "https://static.wikia.nocookie.net/iracing/images/6/6b/2014-02-19-Camping-World-Truck-Series-Logo.jpg/revision/latest?cb=20190528205649",
  [toKey('iracing', 'nascar-camping-world-dirt-chevrolet-silverado-2017')]:
    "https://static.wikia.nocookie.net/iracing/images/c/cf/Camping_World_Truck_Series_logo.webp/revision/latest?cb=20230816023939",
  [toKey('iracing', 'nascar-camping-world-dirt-ford-f150-2020')]:
    "https://static.wikia.nocookie.net/iracing/images/c/ca/Sep15-camping-world-main-image-922x500.jpg/revision/latest?cb=20210921014027",
  [toKey('iracing', 'nascar-camping-world-dirt-toyota-tundra-2017')]:
    "https://static.wikia.nocookie.net/iracing/images/6/67/Toyota20142020.png/revision/latest?cb=20250411205616",
  [toKey('iracing', '1')]:
    "https://static.wikia.nocookie.net/iracing/images/2/2a/Chevrolet19771988.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'nascar-chevrolet-monte-carlo-gen-3-1987')]:
    "https://static.wikia.nocookie.net/iracing/images/2/2a/Chevrolet19771988.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'nascar-chevrolet-monte-carlo-gen-4-2003')]:
    "https://static.wikia.nocookie.net/iracing/images/a/ab/Chevrolet20022009.png/revision/latest?cb=20250411193537",
  [toKey('iracing', 'nascar-craftsman-chevrolet-silverado-2022')]:
    "https://static.wikia.nocookie.net/iracing/images/a/af/NASCAR_Craftsman_Truck_Series_logo.png/revision/latest?cb=20230202003324",
  [toKey('iracing', 'nascar-craftsman-ford-f150')]:
    "https://static.wikia.nocookie.net/iracing/images/a/af/NASCAR_Craftsman_Truck_Series_logo.png/revision/latest?cb=20230202003324",
  [toKey('iracing', 'nascar-craftsman-toyota-tundra-trd-pro')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b4/Toyota.PNG/revision/latest?cb=20210226190255",
  [toKey('iracing', 'nascar-cup-series-chevrolet-camaro-zl1')]:
    "https://static.wikia.nocookie.net/iracing/images/c/c8/Screenshot_2023-08-15_214735.png/revision/latest?cb=20230816024832",
  [toKey('iracing', 'nascar-cup-series-ford-mustang')]:
    "https://static.wikia.nocookie.net/iracing/images/c/c8/Screenshot_2023-08-15_214735.png/revision/latest?cb=20230816024832",
  [toKey('iracing', 'nascar-cup-series-toyota-camry')]:
    "https://static.wikia.nocookie.net/iracing/images/6/67/Toyota20142020.png/revision/latest?cb=20250411205616",
  [toKey('iracing', 'nascar-cup-series-next-gen-chevrolet-camaro-zl1')]:
    "https://static.wikia.nocookie.net/iracing/images/d/df/NASCAR_Cup_Series_logo.png/revision/latest?cb=20200516232143",
  [toKey('iracing', 'nascar-cup-series-next-gen-ford-mustang')]:
    "https://static.wikia.nocookie.net/iracing/images/d/df/NASCAR_Cup_Series_logo.png/revision/latest?cb=20200516232143",
  [toKey('iracing', 'nascar-cup-series-next-gen-toyota-camry')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b4/Toyota.PNG/revision/latest?cb=20210226190255",
  [toKey('iracing', 'nascar-ford-thunderbird-gen-3-1987')]:
    "https://static.wikia.nocookie.net/iracing/images/1/18/Screenshot_2024-03-15_174832.png/revision/latest?cb=20240315215101",
  [toKey('iracing', 'nascar-ford-taurus-gen-4-2003')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ef/Ford8.png/revision/latest?cb=20250411220130",
  [toKey('iracing', 'nascar-pontiac-grand-prix-gen-3-1987')]:
    "https://static.wikia.nocookie.net/iracing/images/f/fe/Screenshot_2024-03-15_174950.png/revision/latest?cb=20240315215101",
  [toKey('iracing', 'nascar-sk-modified')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a4/Picture1-1549906473.png/revision/latest?cb=20190211173433",
  [toKey('iracing', 'nascar-whelen-modified')]:
    "https://static.wikia.nocookie.net/iracing/images/a/a4/Picture1-1549906473.png/revision/latest?cb=20190211173433",
  [toKey('iracing', 'nascar-xfinity-chevrolet-camaro')]:
    "https://static.wikia.nocookie.net/iracing/images/d/d4/Screenshot_2023-08-15_215948.png/revision/latest?cb=20230816030032",
  [toKey('iracing', 'nascar-xfinity-ford-mustang')]:
    "https://static.wikia.nocookie.net/iracing/images/9/9f/NASCAR_Xfinity_Series_logo_2022.png/revision/latest?cb=20220429041407",
  [toKey('iracing', 'nascar-xfinity-toyota-supra')]:
    "https://static.wikia.nocookie.net/iracing/images/6/67/Toyota20142020.png/revision/latest?cb=20250411205616",
  [toKey('iracing', 'porsche-718-cayman-gt4-clubsport-mr')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'porsche-911-gt3-cup-992-2')]:
    "https://static.wikia.nocookie.net/iracing/images/e/eb/Porsche2023present.png/revision/latest?cb=20250412014551",
  [toKey('iracing', 'porsche-911-gt3-r-992')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'porsche-911-rsr-gte')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'porsche-919-hybrid')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'porsche-963-lmdh-gtp')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'porsche-mission-r')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Porsche20142023.png/revision/latest?cb=20250412014552",
  [toKey('iracing', 'pro-2-truck')]:
    "https://static.wikia.nocookie.net/iracing/images/5/51/Picture17-0.png/revision/latest?cb=20190604212053",
  [toKey('iracing', 'pro-4-truck')]:
    "https://static.wikia.nocookie.net/iracing/images/5/51/Picture17-0.png/revision/latest?cb=20190604212053",
  [toKey('iracing', 'radical-sr10')]:
    "https://static.wikia.nocookie.net/iracing/images/2/26/Picture26-0.png/revision/latest?cb=20190729163917",
  [toKey('iracing', 'renault-clio-r-s-v-cup')]:
    "https://static.wikia.nocookie.net/iracing/images/d/d3/Screenshot_2022-05-21_131949.png/revision/latest?cb=20220521182030",
  [toKey('iracing', 'ruf-rt-12r-awd')]:
    "https://static.wikia.nocookie.net/iracing/images/6/62/Picture166.png/revision/latest?cb=20171202160756",
  [toKey('iracing', 'ruf-rt-12r-c-spec')]:
    "https://static.wikia.nocookie.net/iracing/images/b/bf/Picture168.png/revision/latest?cb=20171202160940",
  [toKey('iracing', 'ruf-rt-12r-rwd')]:
    "https://static.wikia.nocookie.net/iracing/images/4/47/Picture170.png/revision/latest?cb=20171202161111",
  [toKey('iracing', 'ruf-rt-12r-track')]:
    "https://static.wikia.nocookie.net/iracing/images/3/3a/Picture172.png/revision/latest?cb=20171202161255",
  [toKey('iracing', 'silver-crown')]:
    "https://static.wikia.nocookie.net/iracing/images/7/7f/Screenshot_2024-02-26_150642.png/revision/latest?cb=20240226200951",
  [toKey('iracing', 'skip-barber-formula-2000')]:
    "https://static.wikia.nocookie.net/iracing/images/2/28/Picture178.png/revision/latest?cb=20171202162007",
  [toKey('iracing', 'sprint-car')]:
    "https://static.wikia.nocookie.net/iracing/images/7/7f/Screenshot_2024-02-26_150642.png/revision/latest?cb=20240226200951",
  [toKey('iracing', 'street-stock-casino-m2')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e2/Picture182.png/revision/latest?cb=20171202162325",
  [toKey('iracing', 'street-stock-eagle-t3')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e2/Picture182.png/revision/latest?cb=20171202162325",
  [toKey('iracing', 'subaru-wrx-sti-vt17x-grc')]:
    "https://static.wikia.nocookie.net/iracing/images/f/fb/Subarulogo2003.png/revision/latest?cb=20250411204421",
  [toKey('iracing', 'super-late-model')]:
    "https://static.wikia.nocookie.net/iracing/images/7/79/Furylogo2016.png/revision/latest/scale-to-width-down/1200?cb=20250413010907",
  [toKey('iracing', 'tatuus-f4-t021')]:
    "https://static.wikia.nocookie.net/iracing/images/8/81/Picture2-1.jpg/revision/latest?cb=20200403001839",
  [toKey('iracing', 'tatuus-usf17-2000')]:
    "https://static.wikia.nocookie.net/iracing/images/8/81/Picture2-1.jpg/revision/latest?cb=20200403001839",
  [toKey('iracing', 'tatuus-usf-pro-2000-pm18')]:
    "https://static.wikia.nocookie.net/iracing/images/8/81/Picture2-1.jpg/revision/latest?cb=20200403001839",
  [toKey('iracing', 'toyota-corolla-scb')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b4/Toyota.PNG/revision/latest?cb=20210226190255",
  [toKey('iracing', 'toyota-monster-energy-cup-car')]:
    "https://static.wikia.nocookie.net/iracing/images/6/67/Toyota20142020.png/revision/latest?cb=20250411205616",
  [toKey('iracing', 'toyota-sf23-super-formula')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b4/Toyota.PNG/revision/latest?cb=20210226190255",
  [toKey('iracing', 'updated-super-late-model')]:
    "https://static.wikia.nocookie.net/iracing/images/8/81/Picture184.png/revision/latest?cb=20171202162502",
  [toKey('iracing', 'usac-360-sprint-car')]:
    "https://static.wikia.nocookie.net/iracing/images/3/3a/Picture41.jpg/revision/latest?cb=20190729181130",
};

export function getCarImage(source, carName) {
  if (!carName) return getFallbackCarImage();
  
  // Normalize string for key lookup
  const name = carName.toLowerCase();
  let id = 'generic';
  
  if (name.includes('992') && name.includes('gt3')) id = 'porsche-992-gt3-r';
  else if (name.includes('audi') && name.includes('r8')) id = 'audi-r8-lms-gt3-legacy';
  else id = name.replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '');

  return CAR_IMAGE_MAP[toKey(source, id)] || getFallbackCarImage();
}

// ---- Track Assets (Verified wikia CDN URLs) ----
const TRACK_IMAGE_MAP = {
  // Spa
  [toKey('iracing', 'spa')]:
    "https://static.wikia.nocookie.net/iracing/images/8/86/Screenshot_2024-05-06_093455.png",

  [toKey('pmr', 'spa')]:
    "https://static.wikia.nocookie.net/iracing/images/8/86/Screenshot_2024-05-06_093455.png",

  // Batch 1: iRacing Tracks
  [toKey('iracing', 'acura-grand-prix-of-long-beach')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f8/LongBeach-Indy-15.192aec489adc6fdee38f5f9b55318e39.png",
  [toKey('iracing', 'adelaide-street-circuit')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ee/Adelaidetrackmap.png",
  [toKey('iracing', 'autodromo-hermanos-rodriguez')]:
    "https://static.wikia.nocookie.net/iracing/images/8/84/Mexico-City-GP-Foro-Sol-2023.png",
  [toKey('iracing', 'autodromo-internazionale-del-mugello')]:
    "https://static.wikia.nocookie.net/iracing/images/7/73/Screenshot_2023-12-06_122029.png",
  [toKey('iracing', 'autodromo-internacional-do-algarve')]:
    "https://static.wikia.nocookie.net/iracing/images/d/d9/Portimao-2021.png",
  [toKey('iracing', 'autodromo-internazionale-enzo-e-dino-ferrari')]:
    "https://static.wikia.nocookie.net/iracing/images/9/95/Imola_09.a536719d321d80fbfc70b26fa16c816f.png",
  [toKey('iracing', 'autodromo-jose-carlos-pace')]:
    "https://static.wikia.nocookie.net/iracing/images/b/b5/Interlagos14.b23fccc965759e1418774e788948ffce.png",
  [toKey('iracing', 'autodromo-nazionale-monza')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4b/MonzaGP10.ae70fedc038ab5723213a44b82abe427.png",
  [toKey('iracing', 'autodromo-nazionale-monza-combined')]:
    "https://static.wikia.nocookie.net/iracing/images/6/67/Monza3.PNG",

  // Batch 2: iRacing Tracks
  [toKey('iracing', 'bakersfield-speedway-at-kevin-harvick-s-kern-raceway')]:
    "https://static.wikia.nocookie.net/iracing/images/3/30/Screenshot_2023-09-06_213547.png",
  [toKey('iracing', 'barber-motorsports-park')]:
    "https://static.wikia.nocookie.net/iracing/images/0/08/Barber-Motorsports-Park.10100179d7992fd7e3e84e81cab67a18.png",
  [toKey('iracing', 'bark-river-international-raceway')]:
    "https://static.wikia.nocookie.net/iracing/images/a/aa/Barkriver.PNG",
  [toKey('iracing', 'brands-hatch-circuit')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4e/Brands-HatchGP03.42809908430a6663c97b2ee38cce2ca7.png",
  [toKey('iracing', 'bristol-motor-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/0/07/Capture-1585680715.JPG",
  [toKey('iracing', 'bristol-motor-speedway-dirt')]:
    "https://static.wikia.nocookie.net/iracing/images/d/d9/Screenshot_2024-05-11_105412.png",
  [toKey('iracing', 'cadwell-park-circuit')]:
    "https://static.wikia.nocookie.net/iracing/images/9/96/Cadwell-Park06.png",

  // Batch 3: iRacing Tracks
  [toKey('iracing', 'caffeine-octane-s-lanier-raceway')]:
    "https://static.wikia.nocookie.net/iracing/images/d/d6/Lanier1.PNG",
  [toKey('iracing', 'caffeine-octane-s-lanier-raceway-dirt')]:
    "https://static.wikia.nocookie.net/iracing/images/0/0c/Lanier2.PNG",
  [toKey('iracing', 'canadian-tire-motorsport-park')]:
    "https://static.wikia.nocookie.net/iracing/images/f/f6/Mosport.1c1c127447493923aebcb063600674ed.png",
  [toKey('iracing', 'cedar-lake-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/e/ed/Ramp_large.jpg",
  [toKey('iracing', 'centripetal-circuit')]:
    "https://static.wikia.nocookie.net/iracing/images/9/9f/CC.png",
  [toKey('iracing', 'charlotte-motor-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/8/8f/Charlotteoval.png",
  [toKey('iracing', 'chicago-street-course')]:
    "https://static.wikia.nocookie.net/iracing/images/2/2a/CSC1.PNG",
  [toKey('iracing', 'chicagoland-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/0/0b/Chicagoland.9b396f0664945a5d527f677bf1e7fd49.png",
  [toKey('iracing', 'circuit-gilles-villeneuve')]:
    "https://static.wikia.nocookie.net/iracing/images/8/8b/Montreal02.25b5a96b2753137308ee40cd0a739f5d.png",

  // Batch 4: iRacing Tracks
  [toKey('iracing', 'circuit-de-barcelona-catalunya')]:
    "https://static.wikia.nocookie.net/iracing/images/d/d6/Picture4-1567717675.png",
  [toKey('iracing', 'circuit-de-ledenon')]:
    "https://static.wikia.nocookie.net/iracing/images/9/9f/Screenshot_2023-09-06_213821.png",
  [toKey('iracing', 'circuit-de-nevers-magny-cours')]:
    "https://static.wikia.nocookie.net/iracing/images/e/e7/Screenshot_2022-12-08_121852.png",
  [toKey('iracing', 'circuit-de-zandvoort')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4c/Screenshot_2023-09-06_214607.png",
  [toKey('iracing', 'circuit-de-zolder')]:
    "https://static.wikia.nocookie.net/iracing/images/2/23/Zolder07.6331cb6770a76688ebc0ed50fbe4939e.png",
  [toKey('iracing', 'circuit-des-24-heures-du-mans')]:
    "https://static.wikia.nocookie.net/iracing/images/6/63/Le-Mans-Sarthe15.aa340890e531840386428f09964195f6.png",
  [toKey('iracing', 'concord-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/4/4f/Concord1.PNG",

  // Batch 5: iRacing Tracks
  [toKey('iracing', 'crandon-international-off-road-raceway')]:
    "https://static.wikia.nocookie.net/iracing/images/8/8a/CrandonFull.PNG",
  [toKey('iracing', 'darlington-raceway')]:
    "https://static.wikia.nocookie.net/iracing/images/3/3c/Darlington_99.69c56d5950f644b666d9203bcb1e849f.png",
  [toKey('iracing', 'daytona-international-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/5/59/Daytona5.PNG",
  [toKey('iracing', 'daytona-international-speedway-2008')]:
    "https://static.wikia.nocookie.net/iracing/images/2/20/Daytona1.PNG",
  [toKey('iracing', 'daytona-international-speedway-dirt')]:
    "https://static.wikia.nocookie.net/iracing/images/3/38/Screenshot_2023-01-09_160357.png",
  [toKey('iracing', 'dirt-track-at-charlotte')]:
    "https://static.wikia.nocookie.net/iracing/images/2/23/Picture05.png",
  [toKey('iracing', 'donington-park-racing-circuit')]:
    "https://static.wikia.nocookie.net/iracing/images/1/1c/DoningtonPark10.445189bb0f7602149471298325d8dce5.png",
  [toKey('iracing', 'dover-motor-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/1/1c/Dover09.85af9b527eda472e1ffcee5e0840bb14.png",

  // Batch 6: iRacing Tracks
  [toKey('iracing', 'eldora-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/7/76/Eldora.png",
  [toKey('iracing', 'five-flags-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/8/81/5Flags.PNG",
  [toKey('iracing', 'fuji-international-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/8/86/Fuji05.png",
  [toKey('iracing', 'gateway-motorsports-park')]:
    "https://static.wikia.nocookie.net/iracing/images/c/c2/Gateway97.33d111e9b7aafc4f39d2ccabe1ac976d.png",
  [toKey('iracing', 'hickory-motor-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/0/04/HickoryTrackMap.PNG",

  // Batch 7: iRacing Tracks
  [toKey('iracing', 'homestead-miami-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/3/36/Screenshot_2021-12-10_183823.png",
  [toKey('iracing', 'hungaroring')]:
    "https://static.wikia.nocookie.net/iracing/images/9/95/Hungaroring03.dab548a48c8bb976baba38bd7d0d3f91.png",
  [toKey('iracing', 'indianapolis-motor-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/2/27/Screenshot_2024-06-04_151448.png",
  [toKey('iracing', 'iowa-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/2/29/Oval2011iowa.png",
  [toKey('iracing', 'irwindale-speedway')]:
    "https://static.wikia.nocookie.net/iracing/images/8/84/Irwindale1.PNG",
  [toKey('iracing', 'kern-county-raceway-park')]:
    "https://static.wikia.nocookie.net/iracing/images/1/12/Screenshot_2023-09-06_213512.png",
  [toKey('iracing', 'knockhill-racing-circuit')]:
    "https://static.wikia.nocookie.net/iracing/images/0/08/Knockhill.0a3c7669a7e2365f03839dfcece05bc4.png",
  [toKey('iracing', 'knoxville-raceway')]:
    "https://static.wikia.nocookie.net/iracing/images/6/6d/Picture202.png",
    // Batch 8: iRacing Tracks (fallback URLs)
    [toKey('iracing', 'kyalami-grand-prix-circuit')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
    [toKey('iracing', 'weathertech-raceway-laguna-seca')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
    [toKey('iracing', 'lakewood-speedway')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
    [toKey('iracing', 'langley-speedway')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
    [toKey('iracing', 'lanier-national-speedway')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
    [toKey('iracing', 'las-vegas-motor-speedway')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
    [toKey('iracing', 'circuit-de-ledenon')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
    [toKey('iracing', 'circuit-de-la-sarthe')]:
        "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png",
};

export function getTrackImage(source, trackName) {
  if (!trackName) return getFallbackTrackImage();
  
  const name = trackName.toLowerCase();
  let id = 'generic';
  
  if (name.includes('spa')) id = 'spa';
  else if (name.includes('monza') && name.includes('combined')) id = 'autodromo-nazionale-monza-combined';
  else if (name.includes('monza')) id = 'autodromo-nazionale-monza';
  else if (name.includes('imola')) id = 'autodromo-internazionale-enzo-e-dino-ferrari';
  else if (name.includes('mugello')) id = 'autodromo-internazionale-del-mugello';
  else if (name.includes('hermanos')) id = 'autodromo-hermanos-rodriguez';
  else if (name.includes('interlagos')) id = 'autodromo-jose-carlos-pace';
  else if (name.includes('bristol') && name.includes('dirt')) id = 'bristol-motor-speedway-dirt';
  else if (name.includes('bristol')) id = 'bristol-motor-speedway';
  else if (name.includes('brands hatch')) id = 'brands-hatch-circuit';
  else if (name.includes('lanier') && name.includes('dirt')) id = 'caffeine-octane-s-lanier-raceway-dirt';
  else if (name.includes('lanier')) id = 'caffeine-octane-s-lanier-raceway';
  else if (name.includes('gilles')) id = 'circuit-gilles-villeneuve';
  else id = name.replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '').replace(/^-+/, '');

  return TRACK_IMAGE_MAP[toKey(source, id)] || getFallbackTrackImage();
}

// ---- Fallbacks ----
export function getFallbackTrackImage() {
  return "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Tracks/Generic/Map.png";
}

export function getFallbackCarImage() {
  return "https://raw.githubusercontent.com/SimHub/SimHub/master/Assets/Cars/Generic/Side.png";
}

export function getGameDisplayName(source) {
    const mapping = {
        'pmr': 'Project Motor Racing',
        'iracing': 'iRacing',
        'acc': 'Assetto Corsa Competizione',
        'lmu': 'Le Mans Ultimate',
        'ac2': 'Assetto Corsa Evo',
        'accevo': 'Assetto Corsa Evo',
        'rennsport': 'Rennsport'
    };
    return mapping[source] || 'Unknown Sim';
};

export function getScoreColor(score) {
    if (score >= 90) return '#10b981'; // Green (Excellent)
    if (score >= 75) return '#fbbf24'; // Yellow (Good)
    if (score >= 50) return '#f97316'; // Orange (Average)
    return '#ef4444'; // Red (Needs work)
};

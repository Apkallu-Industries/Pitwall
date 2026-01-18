// electron/adapters/acc/accCarSpecs.js
// ACC Car Specifications
// Ported to CommonJS

const ACC_CAR_SPECS = {
  // GT3 - 2018
  0: { name: 'Porsche 991 GT3 R', maxRpm: 9250, maxSteer: 400, biasOffset: -21, class: 'GT3' },
  1: { name: 'Mercedes-AMG GT3', maxRpm: 7900, maxSteer: 320, biasOffset: -14, class: 'GT3' },
  2: { name: 'Ferrari 488 GT3', maxRpm: 7300, maxSteer: 240, biasOffset: -17, class: 'GT3' },
  3: { name: 'Audi R8 LMS', maxRpm: 8650, maxSteer: 360, biasOffset: -14, class: 'GT3' },
  4: { name: 'Lamborghini Huracan GT3', maxRpm: 8650, maxSteer: 310, biasOffset: -14, class: 'GT3' },
  5: { name: 'McLaren 650S GT3', maxRpm: 7500, maxSteer: 240, biasOffset: -17, class: 'GT3' },
  6: { name: 'Nissan GT-R Nismo GT3 2018', maxRpm: 7500, maxSteer: 320, biasOffset: -15, class: 'GT3' },
  7: { name: 'BMW M6 GT3', maxRpm: 7100, maxSteer: 283, biasOffset: -15, class: 'GT3' },
  8: { name: 'Bentley Continental GT3 2018', maxRpm: 7400, maxSteer: 320, biasOffset: -7, class: 'GT3' },
  9: { name: 'Porsche 991.2 GT3 Cup', maxRpm: 8500, maxSteer: 400, biasOffset: -5, class: 'GT3' },
  10: { name: 'Nissan GT-R Nismo GT3 2015', maxRpm: 7500, maxSteer: 320, biasOffset: -15, class: 'GT3' },
  11: { name: 'Bentley Continental GT3 2016', maxRpm: 7500, maxSteer: 320, biasOffset: -7, class: 'GT3' },
  12: { name: 'AMR V12 Vantage GT3', maxRpm: 7750, maxSteer: 320, biasOffset: -7, class: 'GT3' },
  13: { name: 'Reiter Engineering R-EX GT3', maxRpm: 8650, maxSteer: 360, biasOffset: -14, class: 'GT3' },
  14: { name: 'Emil Frey Jaguar G3', maxRpm: 8750, maxSteer: 360, biasOffset: -7, class: 'GT3' },
  15: { name: 'Lexus RC F GT3', maxRpm: 7750, maxSteer: 320, biasOffset: -14, class: 'GT3' },
  16: { name: 'Lamborghini Huracan GT3 Evo', maxRpm: 8650, maxSteer: 310, biasOffset: -14, class: 'GT3' },
  17: { name: 'Honda NSX GT3', maxRpm: 7500, maxSteer: 310, biasOffset: -14, class: 'GT3' },
  18: { name: 'Lamborghini Huracan SuperTrofeo', maxRpm: 8650, maxSteer: 310, biasOffset: -14, class: 'GT3' },
  
  // GT3 - 2019
  19: { name: 'Audi R8 LMS Evo', maxRpm: 8650, maxSteer: 360, biasOffset: -14, class: 'GT3' },
  20: { name: 'AMR V8 Vantage', maxRpm: 7250, maxSteer: 320, biasOffset: -7, class: 'GT3' },
  21: { name: 'Honda NSX GT3 Evo', maxRpm: 7650, maxSteer: 310, biasOffset: -14, class: 'GT3' },
  22: { name: 'McLaren 720S GT3', maxRpm: 7700, maxSteer: 240, biasOffset: -17, class: 'GT3' },
  23: { name: 'Porsche 911 II GT3 R', maxRpm: 9250, maxSteer: 400, biasOffset: -21, class: 'GT3' },
  
  // 2020
  24: { name: 'Ferrari 488 GT3 Evo', maxRpm: 7600, maxSteer: 240, biasOffset: -17, class: 'GT3' },
  25: { name: 'Mercedes-AMG GT3 2020', maxRpm: 7600, maxSteer: 320, biasOffset: -14, class: 'GT3' },
  
  // 2021
  26: { name: 'BMW M4 GT3', maxRpm: 8000, maxSteer: 240, biasOffset: -13, class: 'GT3' },
  27: { name: 'Ferrari 296 GT3', maxRpm: 7520, maxSteer: 180, biasOffset: -17, class: 'GT3' },
  28: { name: 'Lamborghini Huracan GT3 Evo2', maxRpm: 8750, maxSteer: 270, biasOffset: -5, class: 'GT3' },
  29: { name: 'Porsche 992 GT3 R', maxRpm: 8650, maxSteer: 310, biasOffset: -14, class: 'GT3' },
  30: { name: 'McLaren 720S GT3 Evo', maxRpm: 7000, maxSteer: 270, biasOffset: -14, class: 'GT3' },
  31: { name: 'Audi R8 LMS GT3 Evo II', maxRpm: 8650, maxSteer: 360, biasOffset: -14, class: 'GT3' },
  
  // GT4
  50: { name: 'Alpine A110 GT4', maxRpm: 6450, maxSteer: 360, biasOffset: -15, class: 'GT4' },
  51: { name: 'Aston Martin Vantage GT4', maxRpm: 7000, maxSteer: 320, biasOffset: -20, class: 'GT4' },
  52: { name: 'Audi R8 LMS GT4', maxRpm: 8650, maxSteer: 360, biasOffset: -15, class: 'GT4' },
  53: { name: 'BMW M4 GT4', maxRpm: 7600, maxSteer: 246, biasOffset: -22, class: 'GT4' },
  55: { name: 'Chevrolet Camaro GT4', maxRpm: 7500, maxSteer: 360, biasOffset: -18, class: 'GT4' },
  56: { name: 'Ginetta G55 GT4', maxRpm: 7200, maxSteer: 360, biasOffset: -18, class: 'GT4' },
  57: { name: 'KTM X-Bow GT4', maxRpm: 6500, maxSteer: 290, biasOffset: -20, class: 'GT4' },
  58: { name: 'Maserati MC GT4', maxRpm: 7000, maxSteer: 450, biasOffset: -15, class: 'GT4' },
  59: { name: 'McLaren 570S GT4', maxRpm: 7600, maxSteer: 240, biasOffset: -9, class: 'GT4' },
  60: { name: 'Mercedes AMG GT4', maxRpm: 7000, maxSteer: 246, biasOffset: -20, class: 'GT4' },
  61: { name: 'Porsche 718 Cayman GT4 Clubsport', maxRpm: 7800, maxSteer: 400, biasOffset: -20, class: 'GT4' },
};

module.exports = {
  ACC_CAR_SPECS
};

// ACC car specifications and dashboard calibration data (trimmed to JS)
// Source: ACC Shared Memory documentation (appendices)

export const accCarSpecsById = {
  12: { id: 12, name: 'Aston Martin Vantage V12 GT3 2013', maxSteeringAngleDeg: 320, maxRpm: 7750 },
  3: { id: 3, name: 'Audi R8 LMS 2015', maxSteeringAngleDeg: 360, maxRpm: 8650 },
  11: { id: 11, name: 'Bentley Continental GT3 2015', maxSteeringAngleDeg: 320, maxRpm: 7500 },
  8: { id: 8, name: 'Bentley Continental GT3 2018', maxSteeringAngleDeg: 320, maxRpm: 7400 },
  7: { id: 7, name: 'BMW M6 GT3 2017', maxSteeringAngleDeg: 283, maxRpm: 7100 },
  14: { id: 14, name: 'Emil Frey Jaguar G3 2012', maxSteeringAngleDeg: 320, maxRpm: 8750 },
  2: { id: 2, name: 'Ferrari 488 GT3 2018', maxSteeringAngleDeg: 240, maxRpm: 7300 },
  17: { id: 17, name: 'Honda NSX GT3 2017', maxSteeringAngleDeg: 310, maxRpm: 7500 },
  13: { id: 13, name: 'Lamborghini Gallardo G3 Reiter 2017', maxSteeringAngleDeg: 360, maxRpm: 8650 },
  4: { id: 4, name: 'Lamborghini Huracan GT3 2015', maxSteeringAngleDeg: 310, maxRpm: 8650 },
  18: { id: 18, name: 'Lamborghini Huracan ST 2015', maxSteeringAngleDeg: 310, maxRpm: 8650 },
  15: { id: 15, name: 'Lexus RCF GT3 2016', maxSteeringAngleDeg: 320, maxRpm: 7750 },
  5: { id: 5, name: 'McLaren 650S GT3 2015', maxSteeringAngleDeg: 240, maxRpm: 7500 },
  1: { id: 1, name: 'Mercedes AMG GT3 2015', maxSteeringAngleDeg: 320, maxRpm: 7900 },
  10: { id: 10, name: 'Nissan GTR Nismo GT3 2015', maxSteeringAngleDeg: 320, maxRpm: 7500 },
  6: { id: 6, name: 'Nissan GTR Nismo GT3 2018', maxSteeringAngleDeg: 320, maxRpm: 7500 },
  0: { id: 0, name: 'Porsche 991 GT3 R 2018', maxSteeringAngleDeg: 400, maxRpm: 9250 },
  9: { id: 9, name: 'Porsche 991 II GT3 Cup 2017', maxSteeringAngleDeg: 400, maxRpm: 8500 },
  20: { id: 20, name: 'Aston Martin V8 Vantage GT3 2019', maxSteeringAngleDeg: 320, maxRpm: 7250 },
  19: { id: 19, name: 'Audi R8 LMS Evo 2019', maxSteeringAngleDeg: 360, maxRpm: 8650 },
  21: { id: 21, name: 'Honda NSX GT3 Evo 2019', maxSteeringAngleDeg: 310, maxRpm: 7650 },
  16: { id: 16, name: 'Lamborghini Huracan GT3 EVO 2019', maxSteeringAngleDeg: 310, maxRpm: 8650 },
  22: { id: 22, name: 'McLaren 720S GT3 2019', maxSteeringAngleDeg: 240, maxRpm: 7700 },
  23: { id: 23, name: 'Porsche 911 II GT3 R 2019', maxSteeringAngleDeg: 400, maxRpm: 9250 },
  50: { id: 50, name: 'Alpine A110 GT4 2018', maxSteeringAngleDeg: 360, maxRpm: 6450 },
  51: { id: 51, name: 'Aston Martin Vantage AMR GT4 2018', maxSteeringAngleDeg: 320, maxRpm: 7000 },
  52: { id: 52, name: 'Audi R8 LMS GT4 2016', maxSteeringAngleDeg: 360, maxRpm: 8650 },
  53: { id: 53, name: 'BMW M4 GT4 2018', maxSteeringAngleDeg: 246, maxRpm: 7600 },
  55: { id: 55, name: 'Chevrolet Camaro GT4 R 2017', maxSteeringAngleDeg: 360, maxRpm: 7500 },
  56: { id: 56, name: 'Ginetta G55 GT4 2012', maxSteeringAngleDeg: 360, maxRpm: 7200 },
  57: { id: 57, name: 'KTM X-Bow GT4 2016', maxSteeringAngleDeg: 290, maxRpm: 6500 },
  58: { id: 58, name: 'Maserati GranTurismo MC GT4 2016', maxSteeringAngleDeg: 450, maxRpm: 7000 },
  59: { id: 59, name: 'McLaren 570S GT4 2016', maxSteeringAngleDeg: 240, maxRpm: 7600 },
  60: { id: 60, name: 'Mercedes AMG GT4 2016', maxSteeringAngleDeg: 246, maxRpm: 7000 },
  61: { id: 61, name: 'Porsche 718 Cayman GT4 MR 2019', maxSteeringAngleDeg: 400, maxRpm: 7800 },
  24: { id: 24, name: 'Ferrari 488 GT3 Evo 2020', maxSteeringAngleDeg: 240, maxRpm: 7600 },
  25: { id: 25, name: 'Mercedes AMG GT3 Evo 2020', maxSteeringAngleDeg: 320, maxRpm: 7600 },
  30: { id: 30, name: 'BMW M4 GT3 2021', maxSteeringAngleDeg: 270, maxRpm: 7000 },
  31: { id: 31, name: 'Audi R8 LMS Evo II 2022', maxSteeringAngleDeg: 360, maxRpm: 8650 },
  27: { id: 27, name: 'BMW M2 Cup 2020', maxSteeringAngleDeg: 180, maxRpm: 7520 },
  26: { id: 26, name: 'Ferrari 488 Challenge Evo 2020', maxSteeringAngleDeg: 240, maxRpm: 8000 },
  29: { id: 29, name: 'Lamborghini Huracan ST Evo2 2021', maxSteeringAngleDeg: 310, maxRpm: 8650 },
  28: { id: 28, name: 'Porsche 992 GT3 Cup 2021', maxSteeringAngleDeg: 270, maxRpm: 8750 },
};

export function rpmToPercent(rpm, maxRpm) {
  if (!maxRpm || maxRpm <= 0) return undefined;
  const pct = rpm / maxRpm;
  return Math.max(0, Math.min(1, pct));
}

export function steerToPercent(steerDeg, maxSteerDeg) {
  if (!maxSteerDeg || maxSteerDeg <= 0) return undefined;
  const pct = Math.abs(steerDeg) / maxSteerDeg;
  return Math.max(0, Math.min(1, pct));
}

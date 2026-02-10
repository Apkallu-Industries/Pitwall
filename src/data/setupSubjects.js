/**
 * Shared Setup Subjects Data
 * 
 * Defines the mapping of setup categories and items for the AI Prediction Engine
 * and the Track-Specific Setup Generator.
 */

export const SETUP_SUBJECTS = {
  Suspension: [
    'Tire pressures', 
    'Toe & Caster', 
    'Springs', 
    'Antiroll bars', 
    'Weight', 
    'Ride height', 
    'Push Rod Length', 
    'Third spring', 
    'Dampers'
  ],
  Drivetrain: [
    'Front wheel drive',
    'Gearbox',
    'Differential',
    'Torque Split',
    'Driver aides'
  ],
  Aerodynamics: [
    'Aerodynamics',
    'Grille Tape',
    'Wicker',
    'Wicker Span',
    'Dive Planes'
  ],
  Other: [
    'Brake Bias',
    'Brake Ducting',
    'Brake Mapping'
  ],
  'Oval Racing': [
    'Cross weight',
    'Trackbar',
    'Spring rubber',
    'Stagger',
    'Sway Bar Arm',
    'Left Bar End',
    'Shock Collar',
    'Spring Perch'
  ]
};

/**
 * Returns a default state object with all subjects enabled
 */
export const getDefaultSubjects = () => {
  const defaults = {};
  Object.entries(SETUP_SUBJECTS).forEach(([category, items]) => {
    defaults[category] = {};
    items.forEach(item => {
      defaults[category][item] = true;
    });
  });
  return defaults;
};

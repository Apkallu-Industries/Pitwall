/**
 * Game Physics Engine Knowledge Base
 * 
 * This file contains deterministic context for individual racing simulations.
 * It is injected into the Cathedral AI prompts to ensure the AI understands
 * the unique tire models, aero logic, and physics quirks of each title.
 */

export const GAME_PHYSICS_CONTEXT = {
  ACC: {
    tire_model: "5-point contact model (set-point physics)",
    pressure_window: "26.0 - 27.0 PSI (Dry GT3)",
    temperature_window: "70°C - 100°C",
    physics_quirks: [
      "Negative toe at the front is highly effective for turn-in despite high wear.",
      "Stiff front ARB is often balanced by soft front springs for kerb compliance.",
      "Brake ducts significantly impact tire core temperatures.",
      "Bumpstops are active and critical for aero platform control."
    ],
    aero_logic: "High sensitivity to rake and front ride height."
  },
  ACEVO: {
    tire_model: "Advanced SET (Sub-surface Elastic Theory)",
    pressure_window: "26.5 - 27.5 PSI (Target)",
    temperature_window: "75°C - 95°C",
    physics_quirks: [
      "Higher fidelity on tire carcass deformation compared to ACC.",
      "Suspension geometry changes dynamically with load more realistically.",
      "Aerodynamic shadowing in dirty air is more pronounced."
    ],
    aero_logic: "Sophisticated diffuser simulation; sensitive to floor sealing."
  },
  IRACING: {
    tire_model: "New Tire Model (NTM v7+)",
    pressure_window: "Variable by car; typically lower for GT3 (20-22 PSI cold).",
    temperature_window: "80°C - 105°C",
    physics_quirks: [
      "Tire thermal degradation is extremely sensitive to sliding.",
      "Camber thrust logic is unique; excessive camber can cause sharp fall-off.",
      "Dampers have high impact on weight transfer authority."
    ],
    aero_logic: "Strong dependency on pitch sensitivity and wing 'stalling' at high angles."
  },
  PMR: {
    tire_model: "Canonical 151-parameter XML mapping",
    pressure_window: "25.0 - 28.0 PSI",
    temperature_window: "70°C - 90°C",
    physics_quirks: [
      "Direct XML property mapping; changes are linear and predictable.",
      "Focus on mechanical grip through spring/ARB ratios.",
      "Simplified aero vs other sims."
    ],
    aero_logic: "Basic lift/drag coefficients with linear scaling."
  },
  LMU: {
    tire_model: "rFactor 2 ISIM (TGM Tire Model)",
    pressure_window: "Car dependent; often very sensitive to 'flat spots'.",
    temperature_window: "85°C - 110°C",
    physics_quirks: [
      "Industry-leading tire flex and heat dispersion simulation.",
      "Chassis flex is simulated and impacts setup effectiveness.",
      "Dampers are highly sophisticated; rebound control is king."
    ],
    aero_logic: "Sophisticated aero maps; very sensitive to speed-sensitive ride height."
  },
  RENNSPORT: {
    tire_model: "Unreal Engine 5 based custom tire simulation",
    pressure_window: "Current alpha target: 26.0 - 27.0 PSI",
    temperature_window: "70°C - 95°C",
    physics_quirks: [
      "Under heavy development; focus on stable baseline pressure.",
      "Aero platform is relatively stable compared to ACC."
    ],
    aero_logic: "Modern CFD-driven models but still evolving."
  }
};

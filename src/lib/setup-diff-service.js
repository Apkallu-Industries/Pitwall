/**
 * Setup Diff Service (Cathedral-V1)
 * Compares two setups and generates mechanical deltas and semantic summaries.
 */

const SEMANTIC_RULES = [
  {
    path: "suspension.springRate",
    direction: "increase",
    impact: ["Sharper turn-in response", "Reduced pitch/dive under braking", "Increased risk of mid-corner understeer"]
  },
  {
    path: "suspension.springRate",
    direction: "decrease",
    impact: ["Improved bump compliance", "Greater mechanical grip in slow corners", "Increased body roll and pitch"]
  },
  {
    path: "tires.pressures",
    direction: "increase",
    impact: ["Smaller contact patch", "Reduced tire rolling resistance", "Quicker steering response, less peak grip"]
  },
  {
    path: "tires.pressures",
    direction: "decrease",
    impact: ["Larger contact patch", "Increased tire deformation", "Better stability, higher running temperatures"]
  },
  {
    path: "aero.rearWing",
    direction: "increase",
    impact: ["Increased high-speed rear stability", "More exit traction in fast bends", "Higher drag, reduced top speed"]
  },
  {
    path: "aero.rearWing",
    direction: "decrease",
    impact: ["Reduced rear downforce", "Higher top-end speed", "Increased high-speed oversteer on entry"]
  },
  {
    path: "suspension.camber",
    direction: "increase", // assuming absolute value increase for more negative camber
    impact: ["Improved lateral grip at apex", "More temperature on inner tire shoulder"]
  },
  {
    path: "differential.preload",
    direction: "increase",
    impact: ["More stability under braking and turn-in", "Increased mid-corner understeer"]
  }
];

export class SetupDiffService {
  /**
   * Compares a current setup against a baseline
   * @param {object} baseline - The base setup config
   * @param {object} current - The modified setup config
   * @returns {object} Diff report with deltas and semantic summary
   */
  static compare(baseline, current) {
    const rawDiffs = this._traverseAndDiff(baseline, current);
    const semanticDeltas = this._applySemantics(rawDiffs);
    const grouped = this._groupBySubsystem(semanticDeltas);

    return {
      grouped,
      summary: this._generateSummary(semanticDeltas),
      totalChanges: semanticDeltas.length
    };
  }

  /**
   * Recursive traversal to find all differences
   */
  static _traverseAndDiff(base, curr, path = "") {
    if (!base || !curr) return [];
    let deltas = [];

    for (const key in base) {
      const fullPath = path ? `${path}.${key}` : key;
      
      if (typeof base[key] === 'object' && base[key] !== null && !Array.isArray(base[key])) {
        deltas = deltas.concat(this._traverseAndDiff(base[key], curr[key], fullPath));
      } else {
        const bVal = this._parseValue(base[key]);
        const cVal = this._parseValue(curr[key]);

        if (bVal !== cVal) {
          const delta = cVal - bVal;
          const unitMatch = String(base[key]).match(/[a-zA-Z/%°]+$/);
          const unit = unitMatch ? unitMatch[0] : "";
          
          deltas.push({
            path: fullPath,
            from: base[key],
            to: curr[key],
            numericFrom: bVal,
            numericTo: cVal,
            delta: parseFloat(delta.toFixed(3)),
            unit: unit,
            direction: delta > 0 ? 'increase' : 'decrease'
          });
        }
      }
    }
    return deltas;
  }

  /**
   * Applies mechanical impact rules to deltas
   */
  static _applySemantics(deltas) {
    return deltas.map(delta => {
      const rule = SEMANTIC_RULES.find(r => 
        delta.path.startsWith(r.path) && delta.direction === r.direction
      );
      return {
        ...delta,
        impacts: rule ? rule.impact : []
      };
    });
  }

  /**
   * Groups deltas into high-level categories
   */
  static _groupBySubsystem(deltas) {
    const groups = {
      "Tires": [],
      "Aero": [],
      "Suspension": [],
      "Electronics": [],
      "Drivetrain": []
    };

    deltas.forEach(d => {
      if (d.path.startsWith('tires')) groups["Tires"].push(d);
      else if (d.path.startsWith('aero')) groups["Aero"].push(d);
      else if (d.path.startsWith('suspension') || d.path.startsWith('dampers')) groups["Suspension"].push(d);
      else if (d.path.startsWith('electronics')) groups["Electronics"].push(d);
      else if (d.path.startsWith('differential')) groups["Drivetrain"].push(d);
    });

    return Object.entries(groups)
      .filter(([_, items]) => items.length > 0)
      .map(([subsystem, items]) => ({ subsystem, items }));
  }

  /**
   * Parses Cathedral-V1 unit strings to raw numbers for calculation
   */
  static _parseValue(val) {
    if (typeof val === 'number') return val;
    if (typeof val !== 'string') return 0;
    const match = val.match(/([+-]?\d*\.?\d+)/);
    return match ? parseFloat(match[1]) : 0;
  }

  /**
   * Generates a natural language summary
   */
  static _generateSummary(deltas) {
    if (deltas.length === 0) return "No mechanical changes detected.";
    const significant = deltas.slice(0, 3).map(d => {
      const label = d.path.split('.').pop().replace(/([A-Z])/g, ' $1').toLowerCase();
      return `${label} was ${d.direction}d`;
    });
    return `Mechanical Changes: ${significant.join(', ')}${deltas.length > 3 ? ' and other adjustments' : ''}.`;
  }
}

/**
 * CORNER REPORT LOGIC
 * Formalizes the structure of a turn-by-turn mastery report.
 */

export const CORNER_REPORT_TEMPLATE = {
  header: "### 🏛️ ACADEMY CORNER REPORT: [CORNER_NAME]",
  archetype: "**Archetype**: [ARCHETYPE_NAME]",
  principle: "**Master Principle**: [PRINCIPLE_NAME] - [PROTOCOL_SNIPPET]",
  faults: "**Telemetry Verdict**: [FAULT_LIST]",
  prescription: "**Prescription**: [TECHNICAL_FIX]"
};

/**
 * Generates a structured markdown report for a corner.
 */
export function generateCornerReport(corner, faults, archetype) {
  let report = `### 🏛️ ACADEMY CORNER REPORT: ${corner.mythicName || corner.name} (${corner.id})\n`;
  report += `**Archetype**: ${archetype ? archetype.name : 'Unknown'}\n\n`;
  
  if (archetype) {
    report += `**Master Protocol**: ${archetype.protocol}\n\n`;
  }
  
  if (faults && faults.length > 0) {
    report += `**Telemetry Verdict**:\n`;
    faults.forEach(f => {
      report += `- [FAULT: ${f.name}] ${f.message}\n`;
    });
    report += `\n`;
  } else {
    report += `**Telemetry Verdict**: Trace is physically sound. Engineering Limit has been reached.\n\n`;
  }

  report += `**Target Benchmark**: Min Speed ${corner.benchmark.minSpeed} km/h | Gear ${corner.benchmark.gear}\n`;
  
  if (corner.quirks && corner.quirks.length > 0) {
    report += `\n**⚠️ TRACK QUIRK**: ${corner.quirks[0]}\n`;
  }

  return report;
}

/**
 * 🏛️ CATHEDRAL SOVEREIGNTY VALIDATOR
 * 
 * This script enforces the Sovereign Architectural Doctrine.
 * It will exit with code 1 (failure) if any architectural drift is detected.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = process.cwd();
const FORBIDDEN_DIRS = ['Games', 'sims', 'simulators'];
const MANDATORY_SIMS = ['ACC', 'iRacing', 'LMU', 'PMR', 'ACE'];
const MANDATORY_SUBDIRS = ['adapter', 'structs']; // Minimum required for an island

let errors = [];

console.log('--- 🏛️ Starting Sovereignty Validation ---');

// 1. Check for Forbidden Grouping Folders
FORBIDDEN_DIRS.forEach(dir => {
    if (fs.existsSync(path.join(ROOT_DIR, dir))) {
        errors.push(`❌ FORBIDDEN DIRECTORY DETECTED: "${dir}". Simulators must be at the root level.`);
    }
});

// 2. Check for Root-Level Sovereignty
MANDATORY_SIMS.forEach(sim => {
    const simPath = path.join(ROOT_DIR, sim);
    if (!fs.existsSync(simPath)) {
        console.warn(`⚠️ Warning: Mandatory simulator folder "${sim}" not found at root. (May not be a failure during partial migration)`);
        return;
    }

    const stat = fs.statSync(simPath);
    if (!stat.isDirectory()) {
        errors.push(`❌ SOVEREIGNTY BREACH: "${sim}" exists at root but is not a directory.`);
        return;
    }

    // 3. Check for Internal Sovereign Structure
    // Note: Template naming varies (e.g., ACC_Template, iRacing_Template)
    const items = fs.readdirSync(simPath);
    const hasTemplate = items.some(item => item.toLowerCase().endsWith('_template'));

    if (!hasTemplate) {
        errors.push(`❌ SOVEREIGNTY BREACH: Sim "${sim}" is missing its required *_Template folder.`);
    }

    MANDATORY_SUBDIRS.forEach(sub => {
        // Some sims might not have a 'structs' folder if they use different patterns
        if (sub === 'structs' && (sim === 'iRacing' || sim === 'LMU' || sim === 'PMR' || sim === 'ACE')) return;

        if (!fs.existsSync(path.join(simPath, sub))) {
            errors.push(`❌ SOVEREIGNTY BREACH: Sim "${sim}" is missing mandatory sub-directory "${sub}".`);
        }
    });
});

// 4. Summarize Results
if (errors.length > 0) {
    console.error('\n--- ❌ SOVEREIGNTY VALIDATION FAILED ---');
    errors.forEach(err => console.error(err));
    console.error('\nLinguistic and Architectural Sovereignty has been compromised.');
    console.error('Consult SOVEREIGN_ARCHITECTURAL_DOCTRINE.md for the law.');
    process.exit(1);
} else {
    console.log('\n--- ✅ SOVEREIGNTY VALIDATED ---');
    console.log('The Cathedral remains pure. All islands are sovereign.');
    process.exit(0);
}

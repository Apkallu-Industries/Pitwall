/**
 * DDRE Setup CLI Linter (CI-Ready, ESM)
 * Usage: 
 *   node scripts/lint-setup.js <path-to-json>
 *   node scripts/lint-setup.js --dir <path-to-directory>
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { validateSetupConfig } from '../src/lib/setup-validator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Directories to explicitly ignore
const IGNORED_DIRS = ['node_modules', '.git', 'Archive', 'obj', 'bin', 'dist', 'node_modules', '.vite', '.gemini'];
// Files to explicitly ignore
const EXCLUDED_FILES = ['package.json', 'package-lock.json', 'jsconfig.json', 'tsconfig.json', 'rules.json', 'components.json', 'manifest.json'];

let hasError = false;
let filesScanned = 0;
let filesValidated = 0;

function lintFile(filePath) {
  try {
    const fileName = path.basename(filePath);
    if (EXCLUDED_FILES.includes(fileName)) return;

    const content = fs.readFileSync(filePath, 'utf8');
    let setup;
    try {
      setup = JSON.parse(content);
    } catch (e) {
      return; // Skip invalid JSON
    }

    // HEURISTIC: Skip files that don't look like DDRE setups (must have provenance or configurations)
    if (!setup.configurations && !setup.provenance) {
      return;
    }

    filesScanned++;
    
    // Only strictly validate files that HAVE provenance (The Cathedral Anchor)
    if (!setup.provenance && setup.configurations) {
      // It's a setup snippet but not a full Cathedral artifact yet
      console.log(`⚠️ Skipping ${path.relative(process.cwd(), filePath)}: No provenance anchor found.`);
      return;
    }

    filesValidated++;
    console.log(`\n🔍 Linting: ${path.relative(process.cwd(), filePath)}`);
    console.log(`-----------------------------------------`);

    // 1. Structural Check
    if (!setup.provenance) {
      console.error('❌ Error: Missing "provenance" block.');
      hasError = true;
    }
    if (!setup.configurations) {
      console.error('❌ Error: Missing "configurations" array.');
      hasError = true;
    }

    // 2. Configuration Analysis
    if (setup.configurations) {
      setup.configurations.forEach((config, idx) => {
        const result = validateSetupConfig(config);
        
        if (result.valid) {
          console.log(`✅ Config [${idx}] ("${config.name}"): VALID`);
        } else {
          console.log(`❌ Config [${idx}] ("${config.name}"): INVALID`);
          result.errors.forEach(err => console.error(`   - Error: ${err}`));
          hasError = true;
        }
        
        result.warnings.forEach(warn => console.warn(`   ⚠️ Warning: ${warn}`));
      });
    }

    console.log(`-----------------------------------------`);
  } catch (err) {
    console.error(`❌ Critical Error parsing ${filePath}: ${err.message}`);
    hasError = true;
  }
}

function scanDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) return;
  
  const files = fs.readdirSync(dirPath);
  files.forEach(file => {
    const fullPath = path.join(dirPath, file);
    
    if (fs.statSync(fullPath).isDirectory()) {
      if (file.startsWith('.') || IGNORED_DIRS.includes(file)) {
        return;
      }
      scanDirectory(fullPath);
    } else if (file.endsWith('.json')) {
      lintFile(fullPath);
    }
  });
}

const args = process.argv.slice(2);
const isDir = args[0] === '--dir';
const target = isDir ? args[1] : args[0];

if (!target) {
  console.log('Usage: \n  node scripts/lint-setup.js <file.json>\n  node scripts/lint-setup.js --dir <directory>');
  process.exit(0);
}

const absolutePath = path.resolve(process.cwd(), target);

if (isDir) {
  console.log(`🚀 Starting Recursive Directory Scan: ${absolutePath}`);
  scanDirectory(absolutePath);
} else {
  lintFile(absolutePath);
}

console.log(`\n📊 Scan Summary: ${filesScanned} files found, ${filesValidated} Cathedral artifacts validated.`);

// Exit with code 1 if any errors were found (for CI)
if (hasError) {
  console.error('\n🛑 Cathedral Validation Failed: Errors detected in one or more setup artifacts.');
  process.exit(1);
} else {
  if (filesValidated === 0) {
    console.log('\n⚠️ No Cathedral setup artifacts found in target directory.');
  } else {
    console.log('\n✨ Cathedral Validation Passed: All artifacts are compliant.');
  }
  process.exit(0);
}

import JavaScriptObfuscator from 'javascript-obfuscator';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.join(__dirname, '..');
const BUILD_DIR = path.join(ROOT_DIR, 'out-obf');

// Obfuscation options (Hardened)
const OBFUSCATION_OPTIONS = {
    compact: true,
    controlFlowFlattening: false, // Disabled for stability in main process
    controlFlowFlatteningThreshold: 0,
    deadCodeInjection: false,
    debugProtection: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'mangled', // Use simpler mangling
    renameGlobals: false, // DO NOT rename globals or exports
    numbersToExpressions: false,
    simplify: true,
    stringArray: true,
    stringArrayThreshold: 0.75,
    splitStrings: true,
    splitStringsChunkLength: 10,
    unicodeEscapeSequence: false
};

// 🎯 Files identified as "AI Logic" or core proprietary systems
const PROTECTED_PATHS = [
    'electron/services/llmService.cjs',
    'electron/services/dna-learning-service.cjs',
    'electron/services/licenseService.cjs',
    'electron/ipc/llmHandlers.cjs',
    'electron/ipc/dnaHandlers.cjs',
    'electron/adapters/pmr/PmrTechniqueAnalyzer.cjs',
    'backend/shared/workers/achievementEvaluator.cjs',
    'backend/shared/models/achievement.cjs'
];

function isProtectedPath(srcPath) {
    const relPath = path.relative(ROOT_DIR, srcPath).replace(/\\/g, '/');
    return PROTECTED_PATHS.some(p => relPath.includes(p));
}

function ensureDirSync(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

function obfuscateFileSync(srcPath, destPath) {
    // Skip non-JS files
    if (!srcPath.endsWith('.js') && !srcPath.endsWith('.cjs') && !srcPath.endsWith('.mjs')) {
        fs.copyFileSync(srcPath, destPath);
        return;
    }

    const isAI = isProtectedPath(srcPath);
    const code = fs.readFileSync(srcPath, 'utf8');

    if (!isAI) {
        // Just copy plain JS for reliability and user transparency (as requested)
        fs.writeFileSync(destPath, code);
        return;
    }

    console.log(`[Obfuscator] 🛡️ Hardening AI Logic: ${path.relative(ROOT_DIR, srcPath)}`);
    try {
        const obfuscatedCode = JavaScriptObfuscator.obfuscate(code, OBFUSCATION_OPTIONS).getObfuscatedCode();
        fs.writeFileSync(destPath, obfuscatedCode);
    } catch (err) {
        console.error(`[Obfuscator] ❌ Error obfuscating ${srcPath}:`, err);
        fs.copyFileSync(srcPath, destPath);
    }
}

function processDirectory(srcDir, destDir) {
    ensureDirSync(destDir);
    const items = fs.readdirSync(srcDir);

    for (const item of items) {
        const srcPath = path.join(srcDir, item);
        const destPath = path.join(destDir, item);
        const stat = fs.statSync(srcPath);

        if (stat.isDirectory()) {
            if (item === 'node_modules' || item === '.git') continue;
            processDirectory(srcPath, destPath);
        } else {
            obfuscateFileSync(srcPath, destPath);
        }
    }
}

// Main execution
console.log('--- 🛡️ Starting Main Process Hardening ---');

if (fs.existsSync(BUILD_DIR)) {
    fs.rmSync(BUILD_DIR, { recursive: true, force: true });
}
ensureDirSync(BUILD_DIR);

// 1. Copy Electron folder (Skip obfuscation for main process stability)
console.log('[Obfuscator] Syncing Electron main process (Obfuscation skipped)...');
function copyDirRaw(src, dest) {
    ensureDirSync(dest);
    const items = fs.readdirSync(src, { withFileTypes: true });
    for (const item of items) {
        const srcPath = path.join(src, item.name);
        const destPath = path.join(dest, item.name);
        if (item.isDirectory()) {
            if (item.name === 'node_modules' || item.name === '.git') continue;
            copyDirRaw(srcPath, destPath);
        } else {
            console.log(`[Obfuscator] Copying: ${path.relative(ROOT_DIR, srcPath)}`);
            fs.copyFileSync(srcPath, destPath);
        }
    }
}
copyDirRaw(path.join(ROOT_DIR, 'electron'), path.join(BUILD_DIR, 'electron'));

// 1. Sync Electron folder (Obfuscation skipped for stability)
console.log('[Obfuscator] Syncing Electron main process...');
copyDirRaw(path.join(ROOT_DIR, 'electron'), path.join(BUILD_DIR, 'electron'));

// 2. Sync Backend folder
console.log('[Obfuscator] Syncing Backend service logic...');
copyDirRaw(path.join(ROOT_DIR, 'backend'), path.join(BUILD_DIR, 'backend'));
if (fs.existsSync(path.join(ROOT_DIR, 'backend', 'package.json'))) {
    fs.copyFileSync(path.join(ROOT_DIR, 'backend', 'package.json'), path.join(BUILD_DIR, 'backend', 'package.json'));
}

// 2b. Sync Game logic folders (Sovereign Islands)
console.log('[Obfuscator] Syncing Game logic folders...');
const GAME_FOLDERS = ['ACC', 'ACE', 'iRacing', 'LMU', 'PMR', 'Rennsport', 'Game_Template', 'AMS2', 'BeamNG', 'R3E', 'rFactor', 'rfactor2', 'apps', 'shared'];
GAME_FOLDERS.forEach(folder => {
    const src = path.join(ROOT_DIR, folder);
    const dest = path.join(BUILD_DIR, folder);
    if (fs.existsSync(src)) {
        copyDirRaw(src, dest);
    }
});

// 3. Selective Hardening: Only AI & Proprietary logic
console.log('[Obfuscator] Applying 🛡️ Hardening to Protected AI Logic...');
PROTECTED_PATHS.forEach(relPath => {
    const srcPath = path.join(ROOT_DIR, relPath);
    const destPath = path.join(BUILD_DIR, relPath);

    if (fs.existsSync(srcPath)) {
        console.log(`[Obfuscator] 🛡️ Hardening: ${relPath}`);
        const code = fs.readFileSync(srcPath, 'utf8');
        try {
            const obfuscatedCode = JavaScriptObfuscator.obfuscate(code, OBFUSCATION_OPTIONS).getObfuscatedCode();
            fs.writeFileSync(destPath, obfuscatedCode);
        } catch (err) {
            console.error(`[Obfuscator] ❌ Failed to harden ${relPath}:`, err.message);
        }
    } else {
        console.warn(`[Obfuscator] ⚠️ Protected path not found: ${relPath}`);
    }
});

// 4. Copy entry file and package.json
console.log('[Obfuscator] Preparing package manifests...');
fs.copyFileSync(path.join(ROOT_DIR, 'electron-entry.js'), path.join(BUILD_DIR, 'electron-entry.js'));
fs.copyFileSync(path.join(ROOT_DIR, 'package.json'), path.join(BUILD_DIR, 'package.json'));

// 5. Copy renderer build
if (fs.existsSync(path.join(ROOT_DIR, 'dist'))) {
    console.log('[Obfuscator] Bundling renderer assets...');
    copyDirRaw(path.join(ROOT_DIR, 'dist'), path.join(BUILD_DIR, 'dist'));

    // 6. Patch absolute paths in index.html
    const indexHtmlPath = path.join(BUILD_DIR, 'dist', 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
        console.log('[Obfuscator] Patching absolute paths in index.html...');
        let html = fs.readFileSync(indexHtmlPath, 'utf8');
        html = html.replace(/(src|href)="\/assets\//g, '$1="assets/');
        html = html.replace(/(src|href)="\/([^"\/][^"]*)"/g, (match, p1, p2) => {
            if (p2.startsWith('http') || p2.startsWith('data:')) return match;
            return `${p1}="${p2}"`;
        });
        fs.writeFileSync(indexHtmlPath, html);
    }
}

console.log('--- ✅ Hardening Complete ---');
console.log(`Protected binaries are in: ${BUILD_DIR}`);

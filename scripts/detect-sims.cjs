// scripts/detect-sims.cjs
const fs = require('fs');
const path = require('path');

const KNOWN_SIMS = [
    'ACC',
    'iRacing',
    'PMR',
    'ACE',
    'LMU',
    'AMS2',
    'BeamNG',
    'R3E',
    'rFactor',
    'rfactor2',
    'Game_Template'
];

const PROJECT_ROOT = process.cwd();
const GAMES_JSON_PATH = path.join(PROJECT_ROOT, 'config', 'games.json');

function syncGamesConfig() {
    if (!fs.existsSync(GAMES_JSON_PATH)) {
        console.error('❌ games.json not found');
        return;
    }

    const config = JSON.parse(fs.readFileSync(GAMES_JSON_PATH, 'utf8'));
    const folders = fs.readdirSync(PROJECT_ROOT);

    config.forEach(entry => {
        // Check if the sim folder exists at root
        // Entry id usually matches the folder name or can be derived from entry path
        const folderName = entry.entry?.split('/')[0] || '';
        const simBase = folderName.replace('_Template', '');

        entry.installed = folders.includes(simBase);
    });

    fs.writeFileSync(GAMES_JSON_PATH, JSON.stringify(config, null, 2), 'utf8');
    console.log('✅ Synchronized games.json with root-level discovery.');
}

if (require.main === module) {
    syncGamesConfig();
}

module.exports = { syncGamesConfig };

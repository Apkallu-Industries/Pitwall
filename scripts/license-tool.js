import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.join(__dirname, '..');
const KEYS_FILE = path.join(ROOT_DIR, 'electron', 'config', 'keys.json');

function generateKey() {
    const segments = [];
    for (let i = 0; i < 4; i++) {
        segments.push(crypto.randomBytes(2).toString('hex').toUpperCase());
    }
    return `DDRE-${segments.join('-')}`;
}

function hashKey(key) {
    return crypto.createHash('sha256').update(key).digest('hex');
}

function addKeyToWhitelist(keyHash) {
    if (!fs.existsSync(path.dirname(KEYS_FILE))) {
        fs.mkdirSync(path.dirname(KEYS_FILE), { recursive: true });
    }

    let config = { authorizedHashes: [], authorizedSteamIds: [] };
    if (fs.existsSync(KEYS_FILE)) {
        config = JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
    }

    if (!config.authorizedHashes.includes(keyHash)) {
        config.authorizedHashes.push(keyHash);
        fs.writeFileSync(KEYS_FILE, JSON.stringify(config, null, 2));
        return true;
    }
    return false;
}

function addSteamToWhitelist(steamId) {
    if (!fs.existsSync(path.dirname(KEYS_FILE))) {
        fs.mkdirSync(path.dirname(KEYS_FILE), { recursive: true });
    }

    let config = { authorizedHashes: [], authorizedSteamIds: [] };
    if (fs.existsSync(KEYS_FILE)) {
        config = JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
    }

    if (!config.authorizedSteamIds.includes(steamId)) {
        config.authorizedSteamIds.push(steamId);
        fs.writeFileSync(KEYS_FILE, JSON.stringify(config, null, 2));
        return true;
    }
    return false;
}

// Main execution
const command = process.argv[2];
const arg = process.argv[3];

if (command === 'gen') {
    const key = generateKey();
    const hash = hashKey(key);
    
    if (addKeyToWhitelist(hash)) {
        console.log('--- 🔑 New License Key Generated ---');
        console.log(`Key:  ${key}`);
        console.log(`Hash: ${hash}`);
        console.log('------------------------------------');
        console.log('✅ Key added to authorized whitelist.');
    } else {
        console.log('❌ Error: Key hash conflict (rare). Try again.');
    }
} else if (command === 'add-steam') {
    if (!arg) {
        console.log('Usage: node scripts/license-tool.js add-steam <steamId>');
        process.exit(1);
    }
    if (addSteamToWhitelist(arg)) {
        console.log(`✅ Steam ID ${arg} added to authorized whitelist.`);
    } else {
        console.log(`⚠️  Steam ID ${arg} is already authorized.`);
    }
} else if (command === 'list') {
    if (fs.existsSync(KEYS_FILE)) {
        const config = JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
        console.log('--- 📋 Authorized Key Hashes ---');
        config.authorizedHashes.forEach((h, i) => console.log(`${i + 1}. ${h}`));
        console.log('\n--- 🎮 Authorized Steam IDs ---');
        (config.authorizedSteamIds || []).forEach((id, i) => console.log(`${i + 1}. ${id}`));
        console.log('-------------------------------');
    } else {
        console.log('No keys.json found.');
    }
} else {
    console.log('Usage: node scripts/license-tool.js [gen|add-steam|list]');
}

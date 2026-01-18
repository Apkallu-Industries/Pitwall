/**
 * Non-Repetition Vault (NRV)
 * 72-hour uniqueness guardrail for LM Studio responses
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Vault file location
const VAULT_PATH = path.join(process.cwd(), 'data', 'nrv-vault.json');
const TTL_MS = 72 * 60 * 60 * 1000; // 72 hours

// In-memory cache
let vault = { entries: [] };

/**
 * Load vault from disk
 */
function loadVault() {
    try {
        if (fs.existsSync(VAULT_PATH)) {
            const data = fs.readFileSync(VAULT_PATH, 'utf8');
            vault = JSON.parse(data);
            prune();
            console.log(`[NRV] Loaded ${vault.entries.length} entries from vault`);
        }
    } catch (e) {
        console.warn('[NRV] Failed to load vault:', e.message);
        vault = { entries: [] };
    }
}

/**
 * Save vault to disk
 */
function saveVault() {
    try {
        fs.mkdirSync(path.dirname(VAULT_PATH), { recursive: true });
        fs.writeFileSync(VAULT_PATH, JSON.stringify(vault, null, 2));
    } catch (e) {
        console.warn('[NRV] Failed to save vault:', e.message);
    }
}

/**
 * Generate hash for content
 */
function hash(content) {
    const str = typeof content === 'string' ? content : JSON.stringify(content);
    return crypto.createHash('sha256').update(str).digest('hex').slice(0, 16);
}

/**
 * Check if content hash exists in vault (within 72hr window)
 */
function hasMatch(contentHash) {
    prune();
    return vault.entries.some(e => e.hash === contentHash);
}

/**
 * Check if any of the content blocks match existing entries
 */
function hasAnyMatch(contentBlocks) {
    prune();
    const hashes = contentBlocks.map(block => hash(block));
    return hashes.some(h => vault.entries.some(e => e.hash === h));
}

/**
 * Add new entry to vault
 */
function add(content, category = 'response') {
    const h = hash(content);
    if (!hasMatch(h)) {
        vault.entries.push({
            hash: h,
            category,
            preview: String(content).slice(0, 100),
            createdAt: Date.now()
        });
        saveVault();
    }
    return h;
}

/**
 * Add multiple entries at once (e.g., setup changes, tips)
 */
function addBatch(items, category = 'item') {
    items.forEach(item => add(item, category));
}

/**
 * Remove expired entries (older than 72 hours)
 */
function prune() {
    const now = Date.now();
    const before = vault.entries.length;
    vault.entries = vault.entries.filter(e => (now - e.createdAt) < TTL_MS);
    if (vault.entries.length !== before) {
        console.log(`[NRV] Pruned ${before - vault.entries.length} expired entries`);
        saveVault();
    }
}

/**
 * Get block list for inclusion in LLM prompt
 */
function getBlockList() {
    prune();
    return vault.entries.map(e => e.hash);
}

/**
 * Get vault stats
 */
function getStats() {
    prune();
    return {
        entryCount: vault.entries.length,
        oldestEntry: vault.entries.length > 0 
            ? new Date(Math.min(...vault.entries.map(e => e.createdAt))).toISOString()
            : null,
        newestEntry: vault.entries.length > 0
            ? new Date(Math.max(...vault.entries.map(e => e.createdAt))).toISOString()
            : null
    };
}

/**
 * Validate LM Studio response - returns true if unique, false if duplicate
 */
function validateResponse(response) {
    if (!response) return false;
    
    // Check entire response
    if (hasMatch(hash(response))) {
        return { valid: false, reason: 'Entire response matches previous' };
    }
    
    // Check individual components
    if (response.setup_changes) {
        for (const change of response.setup_changes) {
            const changeStr = `${change.component}:${change.change}`;
            if (hasMatch(hash(changeStr))) {
                return { valid: false, reason: `Setup change "${changeStr}" matches previous` };
            }
        }
    }
    
    if (response.driving_advice) {
        for (const advice of response.driving_advice) {
            if (hasMatch(hash(advice.tip))) {
                return { valid: false, reason: `Driving tip matches previous` };
            }
        }
    }
    
    return { valid: true };
}

/**
 * Store validated response in vault
 */
function storeResponse(response) {
    add(response, 'full_response');
    
    if (response.setup_changes) {
        response.setup_changes.forEach(change => {
            add(`${change.component}:${change.change}`, 'setup_change');
            add(change.reason, 'reason');
        });
    }
    
    if (response.driving_advice) {
        response.driving_advice.forEach(advice => {
            add(advice.tip, 'driving_tip');
        });
    }
}

// Load vault on module init
loadVault();

module.exports = {
    hash,
    hasMatch,
    hasAnyMatch,
    add,
    addBatch,
    prune,
    getBlockList,
    getStats,
    validateResponse,
    storeResponse
};

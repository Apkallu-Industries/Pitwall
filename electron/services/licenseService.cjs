// License Service
// Ported to CommonJS

const { machineIdSync } = require('node-machine-id');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const crypto = require('crypto');

class LicenseService {
  constructor() {
    this.userDataPath = app.getPath('userData');
    this.licenseFilePath = path.join(this.userDataPath, 'license.dat');
    this.hwid = machineIdSync();
    
    this.authorizedHashes = [];
    this.authorizedSteamIds = [];
    this.loadAuthorizedKeys();
  }

  loadAuthorizedKeys() {
    try {
      const configPath = path.join(app.getAppPath(), 'electron', 'config', 'keys.json');
      if (fs.existsSync(configPath)) {
        const data = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        this.authorizedHashes = data.authorizedHashes || [];
        this.authorizedSteamIds = data.authorizedSteamIds || [];
      } else {
        console.warn('[LicenseService] keys.json not found, using empty whitelist.');
      }
    } catch (error) {
      console.error('[LicenseService] Failed to load authorized keys:', error);
    }
  }

  activateWithSteam(steamId) {
    if (!this.authorizedSteamIds.includes(steamId)) {
      return { success: false, error: 'Steam ID not authorized for this build.' };
    }

    const licenseData = {
      type: 'STEAM',
      steamId: steamId,
      hwid: this.hwid,
      activatedAt: new Date().toISOString(),
      signature: this.hashKey(steamId + this.hwid)
    };

    try {
      fs.writeFileSync(this.licenseFilePath, JSON.stringify(licenseData, null, 2));
      return { success: true };
    } catch (error) {
      console.error('Failed to save Steam license:', error);
      return { success: false, error: 'System error saving license.' };
    }
  }

  getHWID() {
    return this.hwid;
  }

  hashKey(key) {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  verifyLicense() {
    if (!fs.existsSync(this.licenseFilePath)) {
      return { valid: false, status: 'NOT_ACTIVATED', reason: 'Missing license file.' };
    }

    try {
      const encryptedData = fs.readFileSync(this.licenseFilePath, 'utf8');
      const licenseData = JSON.parse(encryptedData);
      
      if (licenseData.hwid !== this.hwid) {
        return { valid: false, status: 'UNAUTHORIZED', reason: 'License bound to another machine.' };
      }

      if (licenseData.type === 'STEAM') {
        const signature = this.hashKey(licenseData.steamId + this.hwid);
        if (signature !== licenseData.signature || !this.authorizedSteamIds.includes(licenseData.steamId)) {
          return { valid: false, status: 'INVALID', reason: 'Steam license signature mismatch or revoked.' };
        }
      } else {
        const keyHash = this.hashKey(licenseData.licenseKey);
        if (!this.authorizedHashes.includes(keyHash)) {
          return { valid: false, status: 'INVALID', reason: 'License key is no longer valid.' };
        }
      }

      return { valid: true, status: 'ACTIVATED', data: licenseData };
    } catch (error) {
      return { valid: false, status: 'CORRUPT', reason: 'License file is corrupted.' };
    }
  }

  validateKey(key) {
    const keyHash = this.hashKey(key);
    return this.authorizedHashes.includes(keyHash);
  }

  activate(licenseKey) {
    if (!this.validateKey(licenseKey)) {
      return { success: false, error: 'Invalid license key.' };
    }

    const licenseData = {
      licenseKey: licenseKey,
      hwid: this.hwid,
      activatedAt: new Date().toISOString(),
      signature: this.hashKey(licenseKey + this.hwid)
    };

    try {
      fs.writeFileSync(this.licenseFilePath, JSON.stringify(licenseData, null, 2));
      return { success: true };
    } catch (error) {
      console.error('Failed to save license:', error);
      return { success: false, error: 'System error saving license.' };
    }
  }

  getLicenseData() {
    const result = this.verifyLicense();
    return result.valid ? result.data : null;
  }
}

module.exports = new LicenseService();

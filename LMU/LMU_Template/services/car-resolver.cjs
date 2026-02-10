const axios = require('axios');

class LMUCarResolver {
    constructor(lmuRestUrl = 'http://localhost:6397') {
        this.lmuRestUrl = lmuRestUrl;
        this.carDatabase = new Map();
        this.isInitialized = false;
        this.initPromise = null;
    }

    async initialize() {
        if (this.initPromise) return this.initPromise;

        this.initPromise = (async () => {
            try {
                console.log('[LMU Car Resolver] Fetching car database from LMU REST API...');
                const response = await axios.get(`${this.lmuRestUrl}/rest/race/car`, { timeout: 5000 });

                if (!response.data || !Array.isArray(response.data)) return false;

                for (const car of response.data) {
                    const teamName = car.name;
                    const manufacturer = car.manufacturer;
                    const fullPath = car.fullPathTree;
                    const pathParts = fullPath.split(', ');
                    const vehicleName = pathParts[pathParts.length - 1];
                    let carClass = pathParts.length >= 3 ? pathParts[1] : 'Unknown';
                    if (carClass === 'GT3') carClass = 'LMGT3';

                    const normalized = this.normalizeTeamName(teamName);
                    if (!this.carDatabase.has(normalized)) {
                        this.carDatabase.set(normalized, { manufacturer, vehicleName, carClass });
                    }
                }
                this.isInitialized = true;
                return true;
            } catch (error) {
                this.isInitialized = false;
                return false;
            }
        })();
        return this.initPromise;
    }

    normalizeTeamName(teamName) {
        if (!teamName) return '';
        return teamName.trim().toLowerCase().replace(/\s+\d+\.\d+$/, '').replace(/:\w+$/, '');
    }

    resolve(rawTeamName) {
        if (!this.isInitialized || !rawTeamName) return null;
        const match = this.carDatabase.get(this.normalizeTeamName(rawTeamName));
        return match ? { car_name: match.vehicleName, car_class: match.carClass } : null;
    }
}

module.exports = LMUCarResolver;

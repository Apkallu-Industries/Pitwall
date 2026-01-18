const TRACK_REGISTRY = {
    'Sebring_2023': { displayName: 'Sebring International Raceway', country: 'USA', length: 6019, year: 2023, series: 'WEC' },
    'PortimaoWEC_2023': { displayName: 'Autódromo Internacional do Algarve', country: 'Portugal', length: 4684, year: 2023, series: 'WEC' },
    'Spa_2023': { displayName: 'Circuit de Spa-Francorchamps', country: 'Belgium', length: 7004, year: 2023, series: 'WEC' },
    'LeMans_2023': { displayName: 'Circuit de la Sarthe', country: 'France', length: 13626, year: 2023, series: 'WEC', nickname: '24 Hours of Le Mans', aliases: ['Le Mans', 'Sarthe'] },
    'Monza_2023': { displayName: 'Autodromo Nazionale di Monza', country: 'Italy', length: 5793, year: 2023, series: 'WEC' },
    'FujiWEC_2023': { displayName: 'Fuji Speedway', country: 'Japan', length: 4563, year: 2023, series: 'WEC' },
    'BahrainWEC_2023': { displayName: 'Bahrain International Circuit', country: 'Bahrain', length: 5412, year: 2023, series: 'WEC' },
    'Qatar_2024': { displayName: 'Lusail International Circuit', country: 'Qatar', length: 5380, year: 2024, series: 'WEC' },
    'ImolaWEC_2024': { displayName: 'Autodromo Enzo e Dino Ferrari', country: 'Italy', length: 4909, year: 2024, series: 'WEC', nickname: 'Imola' },
    'CotAWEC_2024': { displayName: 'Circuit of the Americas', country: 'USA', length: 5513, year: 2024, series: 'WEC', nickname: 'COTA' },
    'Interlagos_2024': { displayName: 'Autódromo José Carlos Pace', country: 'Brazil', length: 4309, year: 2024, series: 'WEC', nickname: 'Interlagos' },
    'Silverstone_2025': { displayName: 'Silverstone Circuit', country: 'United Kingdom', length: 5891, year: 2025, series: 'WEC' },
    'Showroom_2023': { displayName: 'LMU Showroom', country: 'Virtual', length: 0, year: 2023, series: 'Showroom' }
};

class LMUTrackResolver {
    constructor() {
        this.registry = TRACK_REGISTRY;
    }

    resolve(trackId) {
        if (!trackId) return null;
        const normalized = trackId.toLowerCase().trim();
        const match = Object.keys(this.registry).find(key =>
            key.toLowerCase() === normalized ||
            this.registry[key].displayName.toLowerCase() === normalized ||
            this.registry[key].displayName.toLowerCase().includes(normalized) ||
            normalized.includes(this.registry[key].displayName.toLowerCase())
        );
        return match ? { folderId: match, ...this.registry[match] } : null;
    }
}

module.exports = LMUTrackResolver;

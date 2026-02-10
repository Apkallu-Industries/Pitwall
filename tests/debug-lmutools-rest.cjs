const axios = require('axios');

async function debugRest() {
    const urls = [
        'http://[::1]:6397/rest/watch/standings',
        'http://[::1]:6397/rest/watch/sessionInfo',
        'http://localhost:6397/rest/watch/standings',
        'http://localhost:6397/rest/watch/sessionInfo'
    ];

    for (const url of urls) {
        console.log(`\n🔍 Probing: ${url}`);
        try {
            const res = await axios.get(url, { timeout: 2000 });
            console.log(`✅ Success! Status: ${res.status}`);

            if (url.includes('standings')) {
                const standings = Array.isArray(res.data) ? res.data : (res.data.standings || []);
                const player = standings.find(s => s.player || s.isPlayer || s.focus);
                if (player) {
                    console.log('👤 Player Data (Full):');
                    console.log(JSON.stringify(player, null, 2));
                } else {
                    console.log('⚠️ Player not found in standings. Dumping first entry:');
                    console.log(JSON.stringify(standings[0], null, 2));
                }
            } else {
                console.log('📊 Session Info:');
                console.log(JSON.stringify(res.data, null, 2));
            }
        } catch (err) {
            console.log(`❌ Failed: ${err.message}`);
        }
    }
}

debugRest();

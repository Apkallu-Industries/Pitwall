const passport = require('passport');
const { Strategy: SteamStrategy } = require('passport-steam');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');


// Ensure we load .env from the project root or portable exe dir
const projectRoot = path.resolve(__dirname, '..');
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
const envPaths = [
  portableDir ? path.join(portableDir, '.env') : null,
  path.join(projectRoot, '.env'),
  path.join(process.cwd(), '.env')
].filter(Boolean);

let envLoaded = false;
for (const p of envPaths) {
  if (fs.existsSync(p)) {
    dotenv.config({ path: p });
    console.log(`[SteamAuth] Loaded environment from ${p}`);
    envLoaded = true;
    break;
  }
}

if (!envLoaded) {
  dotenv.config();
  console.log('[SteamAuth] Loaded environment from default process location');
}

// Log status of critical keys (safely)
const STEAM_KEY = process.env.STEAM_API_KEY;
console.log('[SteamAuth] Configuration check:', {
  hasApiKey: !!STEAM_KEY,
  cwd: process.cwd()
});
// Default to 8787 if not set, but allow override
const BACKEND_PORT = process.env.TELEMETRY_PORT || 9999;
const BASE_URL = `http://127.0.0.1:${BACKEND_PORT}`;

if (!STEAM_KEY) {
  console.warn('[SteamAuth] WARNING: STEAM_API_KEY is missing! Steam login will fail.');
}

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((obj, done) => {
  done(null, obj);
});

// Configure Strategy
passport.use(new SteamStrategy({
    returnURL: `${BASE_URL}/auth/steam/return`,
    realm: `${BASE_URL}/`,
    apiKey: STEAM_KEY
  },
  function(identifier, profile, done) {
    process.nextTick(function () {
      // Attach the Steam ID to the profile for easy access
      profile.identifier = identifier;
      // In a real app, find/create user in DB here
      return done(null, profile);
    });
  }
));

module.exports = passport;

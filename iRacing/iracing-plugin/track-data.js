// iracing-plugin/track-data.js
// A hardcoded database of corner/sector definitions for popular tracks.
// This serves as the foundation for the "Corner Anchoring" and partial mapping system.
// In the future, this could be replaced by a dynamic system that parses
// iRacing's track files or allows for community contributions.

export const trackCornerMap = {
    "Circuit de Spa-Francorchamps": [
        { name: "La Source", start: 0.005, end: 0.03, type: 'hairpin' },
        { name: "Eau Rouge", start: 0.08, end: 0.13, type: 'elevation-chicane' },
        { name: "Les Combes", start: 0.20, end: 0.24, type: 'chicane' },
        { name: "Bruxelles", start: 0.43, end: 0.47, type: 'hairpin' },
        { name: "Pouhon", start: 0.53, end: 0.58, type: 'sweeper' },
        { name: "Stavelot", start: 0.69, end: 0.73, type: 'sweeper' },
        { name: "Blanchimont", start: 0.78, end: 0.83, type: 'sweeper' },
        { name: "Bus Stop", start: 0.90, end: 0.93, type: 'chicane' },
    ],
    "Watkins Glen International": [
        { name: "The Ninety", start: 0.95, end: 0.05, type: 'long-corner' },
        { name: "The Esses", start: 0.14, end: 0.26, type: 'chicane' },
        { name: "The Chute", start: 0.53, end: 0.58, type: 'kink' },
        { name: "T9", start: 0.82, end: 0.86, type: 'sweeper' },
    ],
    "Autodromo Nazionale Monza": [
        { name: "Variante del Rettifilo", start: 0.05, end: 0.11, type: 'chicane' },
        { name: "Variante della Roggia", start: 0.28, end: 0.32, type: 'chicane' },
        { name: "Lesmo 1 & 2", start: 0.38, end: 0.48, type: 'sweeper' },
        { name: "Variante Ascari", start: 0.63, end: 0.70, type: 'chicane' },
        { name: "Parabolica", start: 0.78, end: 0.88, type: 'long-corner' },
    ],
    "Mazda Raceway Laguna Seca": [
        { name: "Andretti Hairpin", start: 0.07, end: 0.12, type: 'hairpin' },
        { name: "Turn 5", start: 0.29, end: 0.33, type: 'sweeper' },
        { name: "The Corkscrew", start: 0.55, end: 0.61, type: 'elevation-chicane' },
        { name: "Turn 11", start: 0.88, end: 0.94, type: 'sweeper' },
    ]
};

// A much more detailed map for sectored tracks like the Nordschleife.
// This doubles as a "milestone tree."
export const sectoredTrackData = {
    "Nürburgring Nordschleife": {
        totalLengthMeters: 20832,
        sectors: [
            { id: 't13', name: 'T13', startMeter: 0, endMeter: 1500, emotionalCue: "Settle in, find the rhythm", coachingFocus: "Consistency through the initial complex" },
            { id: 'hatzenbach', name: 'Hatzenbach', startMeter: 1500, endMeter: 2500, emotionalCue: "Dance with the car", coachingFocus: "Quick direction changes" },
            { id: 'flugplatz', name: 'Hocheichen / Flugplatz', startMeter: 2500, endMeter: 3500, emotionalCue: "Commitment over the crest", coachingFocus: "Throttle control and stability" },
            { id: 'schwedenkreuz', name: 'Schwedenkreuz', startMeter: 3500, endMeter: 5000, emotionalCue: "Hold your breath", coachingFocus: "High-speed line discipline" },
            { id: 'aremberg', name: 'Aremberg', startMeter: 5000, endMeter: 5500, emotionalCue: "Brake with conviction", coachingFocus: "Heavy braking and trail-braking" },
            { id: 'fuchsrohre', name: 'Fuchsröhre', startMeter: 5500, endMeter: 6500, emotionalCue: "Dive into the dark", coachingFocus: "Handling compression at speed" },
            { id: 'adenauer_forst', name: 'Adenauer Forst', startMeter: 6500, endMeter: 7500, emotionalCue: "Precision over pace", coachingFocus: "Navigating the slow chicane" },
            { id: 'kallenhard', name: 'Kallenhard', startMeter: 7500, endMeter: 9000, emotionalCue: "Patience on the exit", coachingFocus: "Throttle application on a long corner" },
            { id: 'karussell', name: 'Karussell', startMeter: 11000, endMeter: 11500, emotionalCue: "Embrace the banking", coachingFocus: "Maintaining momentum on a unique surface" },
            { id: 'hohe_acht', name: 'Hohe Acht', startMeter: 11500, endMeter: 13000, emotionalCue: "The peak of the mountain", coachingFocus: "Managing elevation changes" },
            { id: 'pflanzgarten', name: 'Pflanzgarten', startMeter: 15000, endMeter: 16500, emotionalCue: "Master the jumps", coachingFocus: "Car control over crests and compressions" },
            { id: 'dottinger_hohe', name: 'Döttinger Höhe', startMeter: 17500, endMeter: 20832, emotionalCue: "Full throttle to the finish", coachingFocus: "Straight-line speed and slipstreaming" },
        ]
    }
};

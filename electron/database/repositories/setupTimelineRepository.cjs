// Setup Timeline Repository
// Ported to CommonJS

const mongoService = require('../mongoService.cjs');
const { v4: uuidv4 } = require('uuid');

const COLLECTION = 'setup_timeline';

class SetupTimelineRepository {
  async recordEvent(eventData) {
    const db = mongoService.getDb();
    const timeline = db.collection(COLLECTION);

    const event = {
      eventId: uuidv4(),
      sessionId: eventData.sessionId,
      timestamp: new Date(),
      eventType: eventData.eventType,
      setupSnapshot: eventData.setupSnapshot,
      delta: eventData.delta || null,
      dnaInfluence: eventData.dnaInfluence || null,
      context: eventData.context || {},
      steamId: eventData.steamId || null,
      createdAt: new Date()
    };

    const result = await timeline.insertOne(event);
    return { ...event, _id: result.insertedId };
  }

  async getSessionTimeline(sessionId, options = {}) {
    const db = mongoService.getDb();
    const timeline = db.collection(COLLECTION);

    const limit = options.limit || 100;
    const sort = options.sort || { timestamp: 1 };

    return await timeline
      .find({ sessionId })
      .sort(sort)
      .limit(limit)
      .toArray();
  }

  async getDriverTimeline(steamId, options = {}) {
    const db = mongoService.getDb();
    const timeline = db.collection(COLLECTION);

    const limit = options.limit || 200;
    const sort = options.sort || { timestamp: -1 };

    return await timeline
      .find({ steamId })
      .sort(sort)
      .limit(limit)
      .toArray();
  }

  async getTrackCarTimeline(trackName, carName, options = {}) {
    const db = mongoService.getDb();
    const timeline = db.collection(COLLECTION);

    const limit = options.limit || 100;
    const sort = options.sort || { timestamp: -1 };

    return await timeline
      .find({
        'setupSnapshot.track': trackName,
        'setupSnapshot.car': carName
      })
      .sort(sort)
      .limit(limit)
      .toArray();
  }

  async analyzePatterns(sessionId) {
    const db = mongoService.getDb();
    const timeline = db.collection(COLLECTION);

    const events = await timeline
      .find({ sessionId })
      .sort({ timestamp: 1 })
      .toArray();

    if (events.length < 2) {
      return { hasPatterns: false, message: 'Insufficient data for pattern analysis' };
    }

    const parameterChanges = {};
    for (const event of events) {
      if (event.delta && event.delta.to) {
        for (const [param, value] of Object.entries(event.delta.to)) {
          if (!parameterChanges[param]) {
            parameterChanges[param] = [];
          }
          parameterChanges[param].push({
            value,
            timestamp: event.timestamp,
            context: event.context
          });
        }
      }
    }

    const convergentParams = {};
    for (const [param, changes] of Object.entries(parameterChanges)) {
      if (changes.length >= 3) {
        const lastThree = changes.slice(-3);
        const allSame = lastThree.every(c => c.value === lastThree[0].value);
        if (allSame) {
          convergentParams[param] = lastThree[0].value;
        }
      }
    }

    return {
      hasPatterns: Object.keys(convergentParams).length > 0,
      convergentParams,
      totalEvents: events.length,
      parameterChanges
    };
  }

  async getDNAInsights(steamId) {
    const db = mongoService.getDb();
    const timeline = db.collection(COLLECTION);

    const events = await timeline
      .find({ 
        steamId,
        dnaInfluence: { $exists: true, $ne: null }
      })
      .sort({ timestamp: -1 })
      .limit(50)
      .toArray();

    if (events.length === 0) {
      return { hasInsights: false };
    }

    const avgDNA = {
      brakingStyle: 0,
      rotationPreference: 0,
      curbAggression: 0,
      count: 0
    };

    for (const event of events) {
      if (event.dnaInfluence) {
        avgDNA.brakingStyle += event.dnaInfluence.brakingStyle || 0;
        avgDNA.rotationPreference += event.dnaInfluence.rotationPreference || 0;
        avgDNA.curbAggression += event.dnaInfluence.curbAggression || 0;
        avgDNA.count++;
      }
    }

    if (avgDNA.count > 0) {
      avgDNA.brakingStyle /= avgDNA.count;
      avgDNA.rotationPreference /= avgDNA.count;
      avgDNA.curbAggression /= avgDNA.count;
    }

    return {
      hasInsights: true,
      inferredDNA: {
        brakingStyle: avgDNA.brakingStyle,
        rotationPreference: avgDNA.rotationPreference,
        curbAggression: avgDNA.curbAggression
      },
      sampleSize: avgDNA.count
    };
  }

  async deleteSessionTimeline(sessionId) {
    const db = mongoService.getDb();
    const timeline = db.collection(COLLECTION);
    const result = await timeline.deleteMany({ sessionId });
    return result.deletedCount;
  }
}

module.exports = new SetupTimelineRepository();

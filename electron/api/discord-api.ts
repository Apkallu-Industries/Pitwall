// electron/api/discord-api.ts
import * as express from "express";
import { Request, Response, NextFunction } from "express";
import axios from "axios";
import fs from "fs";
import path from "path";
import { MongoClient, Db, ObjectId } from "mongodb";
import { v4 as uuidv4 } from 'uuid';
import { LMStudioClient } from "@lmstudio/sdk";

const router = express.Router();

// 🎯 Correlation ID middleware for request tracing
router.use((req: any, _res: Response, next: NextFunction) => {
  req.correlationId = uuidv4();
  next();
});

// ------------------------------------------------------------------
// Configuration & SDK Initialization
// ------------------------------------------------------------------
const LM_STUDIO_URL = process.env.LM_STUDIO_URL ?? "http://localhost:1234";
const lms = new LMStudioClient({ baseUrl: LM_STUDIO_URL.replace(/\/v1$/, "") });

// ------------------------------------------------------------------
// Model Tiers - Supports hardware from 8GB RAM to 32GB+ VRAM
// ------------------------------------------------------------------
const MODEL_TIERS = {
  tiny: "TinyLlama-1.1B-Chat-v1.0",      // ~1 GB - No GPU / 8GB RAM
  light: "qwen3-4b-instruct-2507",        // ~2.3 GB - Integrated GPU / 16GB RAM
  fast: "granite-4-h-tiny",               // ~4 GB - Entry GPU (6GB)
  balanced: "deepseek-r1-0528-qwen3-8b",  // ~4.7 GB - Mid GPU (8-12GB) [MoE]
  smart: "gpt-oss-20b",                   // ~11 GB - Good GPU (16GB)
  power: "nemotron-3-nano-30b",           // ~23 GB - High-end (24GB)
  full: "seed-oss-36b"                    // ~20 GB - Enthusiast (32GB+)
};

// User preference storage (in-memory, could be moved to DB)
const userModelPreference: Record<string, keyof typeof MODEL_TIERS> = {};

/**
 * Get the model for a given command and optional user preference
 */
const getModel = (command: string, userId?: string): string | null => {
  // Check user preference first
  const userTier = userId ? userModelPreference[userId] : null;
  
  // Database-only commands - no model needed
  const dbOnlyCommands = ["pb", "recentlaps", "achievements", "progress", 
    "leaderboard", "debug", "linksteam", "unlinksteam", "setup-list", 
    "rival-add", "team-create"];
  if (dbOnlyCommands.includes(command)) return null;

  // Command-specific routing with tier fallback
  const commandTiers: Record<string, keyof typeof MODEL_TIERS> = {
    // Light commands (4-8B)
    "lap": "balanced",
    "comparelap": "balanced",
    "quest": "light",
    // Medium commands (8-20B)
    "pace": "smart",
    "setup-diff": "smart",
    "coach-turn": "smart",
    "coach-sector": "smart",
    "omen": "balanced",
    // Heavy commands (20-36B)
    "setup": "smart",
    "setup-recommend": "full",
    "coach": "smart",
    "coach-style": "full",
    "prophecy": "full",
    "summon": "full"
  };

  const targetTier = userTier ?? commandTiers[command] ?? "balanced";
  return MODEL_TIERS[targetTier];
};

// ------------------------------------------------------------------
// Helper utilities
// ------------------------------------------------------------------
const loadPrompt = (name: string): string => {
  try {
    return fs.readFileSync(path.join(__dirname, "..", "..", "prompts", `${name}.txt`), "utf8");
  } catch {
    console.warn(`[Discord API] Prompt file not found: ${name}.txt`);
    return "You are a helpful racing assistant. Respond in JSON format.";
  }
};

/**
 * Call LM Studio with the given prompt and payload
 */
async function callLM(modelSpecifier: string, systemPrompt: string, userContent: string) {
  try {
    // 1. Ensure the model is loaded. 
    // In LM Studio SDK, we can use lms.llm.load() which returns a model object.
    // If it's already loaded, it returns the existing one or loads it if not.
    const model = await lms.llm.load(modelSpecifier, {
      config: {
        // You can add hardware/load configurations here in the future
      }
    });

    // 2. Perform the completion
    const prediction = model.respond([
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent }
    ], {
      temperature: 0.7,
      maxTokens: 1024
    });

    // 3. Collect the result (SDK prediction is an async iterable for streaming, 
    // but we'll collect it all for now to keep compatibility with existing code)
    let content = "";
    for await (const chunk of prediction) {
      content += chunk.content;
    }

    // Return in a format compatible with previous axios response structure
    return {
      data: {
        choices: [
          {
            message: {
              content: content
            }
          }
        ]
      }
    };
  } catch (err: any) {
    console.error(`[LM SDK Error] Failed to call model ${modelSpecifier}:`, err.message);
    throw err;
  }
}

// 🎯 Admin webhook for error & critical notifications
const ADMIN_ERROR_WEBHOOK_URL = "https://discord.com/api/webhooks/1456029799960150201/aeYf_-9nvA5XAtzKQcUDx2CAZHQGd0KFi6xDB-TBw-3VkM9K4njJPZL1kqqDLjIztvyG";

async function sendErrorWebhook(content: string, severity: string = 'ERROR') {
  const emojiMap: Record<string, string> = {
    INFO: 'ℹ️', WARN: '⚠️', ERROR: '❌', CRITICAL: '🚨'
  };
  const prefix = emojiMap[severity] || '❌';
  try {
    await axios.post(ADMIN_ERROR_WEBHOOK_URL, { content: `${prefix} **[${severity}]** ${content}` });
  } catch (err) {
    console.error('[Admin Webhook] Failed to send error notification:', err);
  }
}

// 🎯 Discord webhook for real-time notifications
const DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/1456028938131476500/CZwWt1BhpaoPzSNNseMzVMw2e93u2qk3bxNHQblO3VR8nG5s2w5ZGd0PSAHk5ZaqEvaB";

async function sendWebhook(content: string) {
  try {
    await axios.post(DISCORD_WEBHOOK_URL, { content });
  } catch (err) {
    console.error('[Webhook] Failed to send notification:', err);
  }
}

// ------------------------------------------------------------------
// MongoDB Connection
// ------------------------------------------------------------------
const mongo = new MongoClient(process.env.MONGODB_URI ?? "mongodb://localhost:27017");
let db: Db;
mongo.connect().then(() => (db = mongo.db(process.env.MONGODB_DB ?? "ddre")));

// ==================================================================
// IDENTITY & LINKING ENDPOINTS
// ==================================================================

// GET /resolveSteam - Resolve Steam ID from Discord ID
router.get("/resolveSteam", async (req: Request, res: Response) => {
  const discordId = req.query.discordId as string;
  if (!discordId) return res.status(400).json({ error: "discordId required" });
  const doc = await db.collection("licenses").findOne({ discordId });
  res.json({ steamId: doc?.steamId ?? "unknown" });
});

// POST /linksteam - Link Discord to Steam ID
router.post("/linksteam", async (req: Request, res: Response) => {
  const { discordId, steamId } = req.body;
  if (!discordId || !steamId) {
    return res.status(400).json({ error: "discordId and steamId required" });
  }
  await db.collection("licenses").updateOne(
    { discordId },
    { $set: { discordId, steamId, linkedAt: new Date() } },
    { upsert: true }
  );
  res.json({ ok: true, message: `Linked Discord ${discordId} to Steam ${steamId}` });
});

// POST /unlinksteam - Remove Discord-Steam mapping
router.post("/unlinksteam", async (req: Request, res: Response) => {
  const { discordId } = req.body;
  if (!discordId) return res.status(400).json({ error: "discordId required" });
  await db.collection("licenses").deleteOne({ discordId });
  res.json({ ok: true, message: "Unlinked successfully" });
});

// ==================================================================
// LAP TRACKING ENDPOINTS
// ==================================================================

// GET /pb - Personal best lap for driver
router.get("/pb", async (req: Request, res: Response) => {
  const { discordId, steamId: querySteamId, game, track, car } = req.query;
  
  let steamId = querySteamId as string;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }
  if (!steamId) return res.status(400).json({ error: "steamId or discordId required" });

  const filter: any = { steamId };
  if (game) filter.game = game;
  if (track) filter.track = track;
  if (car) filter.car = car;

  const bestLap = await db.collection("laps")
    .find(filter)
    .sort({ lap_time_ms: 1 })
    .limit(1)
    .next();

  if (!bestLap) {
    return res.json({ embed: { title: "Personal Best", description: "No laps recorded yet." } });
  }

  const minutes = Math.floor(bestLap.lap_time_ms / 60000);
  const seconds = ((bestLap.lap_time_ms % 60000) / 1000).toFixed(3);
  const timeStr = `${minutes}:${seconds.padStart(6, '0')}`;

  res.json({
    embed: {
      title: "🏆 Personal Best",
      fields: [
        { name: "Time", value: timeStr, inline: true },
        { name: "Track", value: bestLap.track ?? "Unknown", inline: true },
        { name: "Car", value: bestLap.car ?? "Unknown", inline: true },
        { name: "Game", value: bestLap.game ?? "Unknown", inline: true }
      ]
    }
  });
});

// GET /recentlaps - Show last N laps
router.get("/recentlaps", async (req: Request, res: Response) => {
  const { discordId, steamId: querySteamId, count = "5" } = req.query;
  
  let steamId = querySteamId as string;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }
  if (!steamId) return res.status(400).json({ error: "steamId or discordId required" });

  const limit = Math.min(parseInt(count as string) || 5, 20);
  const laps = await db.collection("laps")
    .find({ steamId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  if (laps.length === 0) {
    return res.json({ embed: { title: "Recent Laps", description: "No laps recorded yet." } });
  }

  const lapList = laps.map((lap, i) => {
    const minutes = Math.floor(lap.lap_time_ms / 60000);
    const seconds = ((lap.lap_time_ms % 60000) / 1000).toFixed(3);
    return `${i + 1}. ${minutes}:${seconds.padStart(6, '0')} - ${lap.track} (${lap.car})`;
  }).join("\n");

  res.json({
    embed: {
      title: `📋 Recent Laps (Last ${laps.length})`,
      description: lapList
    }
  });
});

// POST /comparelap - Compare lap to PB, benchmark, and average
router.post("/comparelap", async (req: Request, res: Response) => {
  const { time, game, track, car, discordId, steamId: bodySteamId } = req.body;
  
  let steamId = bodySteamId;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }

  // Parse submitted time
  const parts = time.split(":").map(Number);
  const submittedMs = parts[0] * 60000 + parts[1] * 1000 + Math.round((parts[2] || 0) * 1000);

  // Get personal best
  const pbLap = await db.collection("laps")
    .find({ steamId, game, track, car })
    .sort({ lap_time_ms: 1 })
    .limit(1)
    .next();

  // Get recent average (last 10 laps)
  const recentLaps = await db.collection("laps")
    .find({ steamId, game, track, car })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();
  
  const avgMs = recentLaps.length > 0 
    ? Math.round(recentLaps.reduce((sum, l) => sum + l.lap_time_ms, 0) / recentLaps.length)
    : null;

  const model = getModel("comparelap", steamId);
  let aiAnalysis = null;
  
  if (model) {
    try {
      const systemPrompt = loadPrompt("compare_lap");
      const payload = {
        submitted_lap_ms: submittedMs,
        personal_best_ms: pbLap?.lap_time_ms ?? null,
        recent_average_ms: avgMs,
        track, car, game
      };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      aiAnalysis = lmResp.data.choices?.[0]?.message?.content;
    } catch (err) {
      console.error("[comparelap] LM call failed:", err);
    }
  }

  const deltaToPb = pbLap ? submittedMs - pbLap.lap_time_ms : null;
  const deltaToAvg = avgMs ? submittedMs - avgMs : null;

  res.json({
    embed: {
      title: "📊 Lap Comparison",
      fields: [
        { name: "Submitted", value: time, inline: true },
        { name: "Personal Best", value: pbLap ? `${Math.floor(pbLap.lap_time_ms / 60000)}:${((pbLap.lap_time_ms % 60000) / 1000).toFixed(3)}` : "N/A", inline: true },
        { name: "Delta to PB", value: deltaToPb !== null ? `${deltaToPb >= 0 ? '+' : ''}${(deltaToPb / 1000).toFixed(3)}s` : "N/A", inline: true },
        { name: "Recent Avg", value: avgMs ? `${Math.floor(avgMs / 60000)}:${((avgMs % 60000) / 1000).toFixed(3)}` : "N/A", inline: true },
        { name: "Delta to Avg", value: deltaToAvg !== null ? `${deltaToAvg >= 0 ? '+' : ''}${(deltaToAvg / 1000).toFixed(3)}s` : "N/A", inline: true },
        ...(aiAnalysis ? [{ name: "Analysis", value: aiAnalysis, inline: false }] : [])
      ]
    }
  });
});

// GET /pace - Analyze pace and consistency
router.get("/pace", async (req: Request, res: Response) => {
  const { discordId, steamId: querySteamId, game, track, car } = req.query;
  
  let steamId = querySteamId as string;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }
  if (!steamId) return res.status(400).json({ error: "steamId or discordId required" });

  const filter: any = { steamId };
  if (game) filter.game = game;
  if (track) filter.track = track;
  if (car) filter.car = car;

  const laps = await db.collection("laps")
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();

  if (laps.length < 3) {
    return res.json({ embed: { title: "Pace Analysis", description: "Need at least 3 laps for pace analysis." } });
  }

  const times = laps.map(l => l.lap_time_ms);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const stdDev = Math.sqrt(times.reduce((sum, t) => sum + Math.pow(t - avg, 2), 0) / times.length);
  const fastest = Math.min(...times);
  const slowest = Math.max(...times);

  const model = getModel("pace", steamId);
  let aiAnalysis = null;

  if (model) {
    try {
      const systemPrompt = loadPrompt("pace_analysis");
      const payload = { laps: times, average_ms: avg, std_dev_ms: stdDev, fastest_ms: fastest, slowest_ms: slowest };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      aiAnalysis = lmResp.data.choices?.[0]?.message?.content;
    } catch (err) {
      console.error("[pace] LM call failed:", err);
    }
  }

  const consistencyRating = stdDev < 500 ? "Excellent" : stdDev < 1000 ? "Good" : stdDev < 1500 ? "Moderate" : "Inconsistent";

  res.json({
    embed: {
      title: "📈 Pace Analysis",
      fields: [
        { name: "Laps Analyzed", value: `${laps.length}`, inline: true },
        { name: "Average", value: `${Math.floor(avg / 60000)}:${((avg % 60000) / 1000).toFixed(3)}`, inline: true },
        { name: "Consistency", value: `${consistencyRating} (±${(stdDev / 1000).toFixed(3)}s)`, inline: true },
        { name: "Fastest", value: `${Math.floor(fastest / 60000)}:${((fastest % 60000) / 1000).toFixed(3)}`, inline: true },
        { name: "Slowest", value: `${Math.floor(slowest / 60000)}:${((slowest % 60000) / 1000).toFixed(3)}`, inline: true },
        ...(aiAnalysis ? [{ name: "AI Insights", value: aiAnalysis, inline: false }] : [])
      ]
    }
  });
});

// POST /lap - Record lap and get AI commentary (existing, enhanced)
router.post("/lap", async (req: Request, res: Response) => {
  const { time, game, track, car, discordId, steamId } = req.body;
  const parts = time.split(":").map(Number);
  const lap_time_ms = parts[0] * 60000 + parts[1] * 1000 + Math.round((parts[2] || 0) * 1000);

  const lapDoc = { steamId, discordId, game, track, car, lap_time_ms, source: "discord", createdAt: new Date() };
  await db.collection("laps").insertOne(lapDoc);

  const bestLapDoc = await db.collection("laps").find({ steamId }).sort({ lap_time_ms: 1 }).limit(1).next();
  const totalLaps = await db.collection("laps").countDocuments({ steamId });
  const isPersonalBest = bestLapDoc && bestLapDoc.lap_time_ms === lap_time_ms;

  const model = getModel("lap", steamId);
  let commentary = "—";
  
  if (model) {
    try {
      const systemPrompt = loadPrompt("lap_commentary");
      const payload = { time, game, track, car, lap_time_ms, isPersonalBest, totalLaps };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      commentary = lmResp.data.choices?.[0]?.message?.content ?? "—";
    } catch (err) {
      console.error("[lap] LM call failed:", err);
    }
  }

  await db.collection("discordLogs").insertOne({ command: "lap", discordId, steamId, request: req.body, ts: new Date() });
  
  const pbNote = isPersonalBest ? "🏆 **Personal Best!**" : "";
  await sendWebhook(`🕒 **New Lap** – ${steamId}\nTime: ${time} at ${track}\n${pbNote}`);

  res.json({
    embed: {
      title: "New Lap Logged",
      description: `${time} at ${track} in ${car}`,
      fields: [
        { name: "Game", value: game, inline: true },
        { name: "Track", value: track, inline: true },
        { name: "Car", value: car, inline: true },
        { name: "Personal Best", value: isPersonalBest ? "Yes 🏆" : "No", inline: true },
        { name: "Total Laps", value: `${totalLaps}`, inline: true },
        { name: "Commentary", value: commentary, inline: false }
      ]
    }
  });
});

// ==================================================================
// SETUP ENDPOINTS
// ==================================================================

// GET /setup/list - List all setups for driver
router.get("/setup/list", async (req: Request, res: Response) => {
  const { discordId, steamId: querySteamId, game, track, car } = req.query;
  
  let steamId = querySteamId as string;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }
  if (!steamId) return res.status(400).json({ error: "steamId or discordId required" });

  const filter: any = { steamId };
  if (game) filter.game = game;
  if (track) filter.track = track;
  if (car) filter.car = car;

  const setups = await db.collection("setups")
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  if (setups.length === 0) {
    return res.json({ embed: { title: "Your Setups", description: "No setups saved yet." } });
  }

  const setupList = setups.map((s, i) => 
    `${i + 1}. **${s.track}** - ${s.car} (${s.game}) [ID: ${s._id}]`
  ).join("\n");

  res.json({
    embed: {
      title: `🛠️ Your Setups (${setups.length})`,
      description: setupList
    }
  });
});

// POST /setup/diff - Compare two setups
router.post("/setup/diff", async (req: Request, res: Response) => {
  const { id1, id2 } = req.body;
  if (!id1 || !id2) return res.status(400).json({ error: "id1 and id2 required" });

  try {
    const setup1 = await db.collection("setups").findOne({ _id: new ObjectId(id1) });
    const setup2 = await db.collection("setups").findOne({ _id: new ObjectId(id2) });

    if (!setup1 || !setup2) {
      return res.status(404).json({ error: "One or both setups not found" });
    }

    const model = getModel("setup-diff");
    let analysis = "Comparison data only";

    if (model) {
      try {
        const systemPrompt = loadPrompt("setup_validation");
        const payload = { setup1: setup1.setup, setup2: setup2.setup, context: { track1: setup1.track, track2: setup2.track } };
        const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
        analysis = lmResp.data.choices?.[0]?.message?.content ?? analysis;
      } catch (err) {
        console.error("[setup/diff] LM call failed:", err);
      }
    }

    res.json({
      embed: {
        title: "🔍 Setup Comparison",
        fields: [
          { name: "Setup 1", value: `${setup1.track} - ${setup1.car}`, inline: true },
          { name: "Setup 2", value: `${setup2.track} - ${setup2.car}`, inline: true },
          { name: "Analysis", value: analysis, inline: false }
        ]
      }
    });
  } catch (err) {
    return res.status(400).json({ error: "Invalid setup ID format" });
  }
});

// POST /setup/recommend - Generate recommended baseline setup
router.post("/setup/recommend", async (req: Request, res: Response) => {
  const { game, track, car, carClass, conditions } = req.body;

  const model = getModel("setup-recommend");
  if (!model) {
    return res.status(503).json({ error: "No LM model available for setup recommendations" });
  }

  try {
    const systemPrompt = loadPrompt("setup_recommend");
    const payload = { game, track, car, carClass, conditions };
    const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
    const recommendation = lmResp.data.choices?.[0]?.message?.content ?? "Unable to generate recommendation";

    res.json({
      embed: {
        title: "🎯 Recommended Baseline Setup",
        description: `For ${car} at ${track}`,
        fields: [
          { name: "Game", value: game || "Any", inline: true },
          { name: "Car Class", value: carClass || "Unknown", inline: true },
          { name: "Conditions", value: conditions || "Dry", inline: true },
          { name: "Recommendation", value: recommendation, inline: false }
        ]
      }
    });
  } catch (err) {
    console.error("[setup/recommend] LM call failed:", err);
    res.status(500).json({ error: "Failed to generate recommendation" });
  }
});

// POST /setup - Store setup and get AI validation (existing, enhanced)
router.post("/setup", async (req: Request, res: Response) => {
  const { game, track, car, setup, discordId, steamId } = req.body;
  if (!setup || typeof setup !== "object") {
    return res.status(400).json({ error: "Invalid setup payload" });
  }

  const setupDoc = { steamId, discordId, game, track, car, setup, source: "discord", createdAt: new Date() };
  await db.collection("setups").insertOne(setupDoc);

  const model = getModel("setup", steamId);
  let validation = "Setup saved.";

  if (model) {
    try {
      const systemPrompt = loadPrompt("setup_validation");
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(setupDoc));
      validation = lmResp.data.choices?.[0]?.message?.content ?? validation;
    } catch (err) {
      console.error("[setup] LM call failed:", err);
    }
  }

  await db.collection("discordLogs").insertOne({ command: "setup", discordId, steamId, request: req.body, ts: new Date() });
  await sendWebhook(`🛠️ **New Setup** – ${steamId}\n${game} | ${track} | ${car}`);

  res.json({
    embed: {
      title: "New Setup Uploaded",
      fields: [
        { name: "Game", value: game, inline: true },
        { name: "Track", value: track, inline: true },
        { name: "Car", value: car, inline: true },
        { name: "Validation", value: validation, inline: false }
      ]
    }
  });
});

// ==================================================================
// COACHING ENDPOINTS
// ==================================================================

// POST /coach - General coaching question (existing, enhanced)
router.post("/coach", async (req: Request, res: Response) => {
  const { question, game, track, car, discordId, steamId } = req.body;
  
  const model = getModel("coach", steamId);
  let answer = "Unable to provide coaching at this time.";

  if (model) {
    try {
      const systemPrompt = loadPrompt("coach_question");
      const payload = { question, game, track, car, steamId };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      answer = lmResp.data.choices?.[0]?.message?.content ?? answer;
    } catch (err) {
      console.error("[coach] LM call failed:", err);
    }
  }

  await db.collection("discordLogs").insertOne({ command: "coach", discordId, steamId, request: req.body, ts: new Date() });
  await sendWebhook(`💬 **Coach Query** – ${steamId}\nQ: ${question}`);

  res.json({ content: answer });
});

// POST /coach/turn - Turn-specific advice
router.post("/coach/turn", async (req: Request, res: Response) => {
  const { turnNumber, track, car, game, issue, discordId, steamId } = req.body;

  const model = getModel("coach-turn", steamId);
  let advice = "Unable to provide turn advice at this time.";

  if (model) {
    try {
      const systemPrompt = loadPrompt("coach_question");
      const payload = { type: "turn", turnNumber, track, car, game, issue, steamId };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      advice = lmResp.data.choices?.[0]?.message?.content ?? advice;
    } catch (err) {
      console.error("[coach/turn] LM call failed:", err);
    }
  }

  res.json({
    embed: {
      title: `🎯 Turn ${turnNumber} Advice`,
      description: `${track} - ${car}`,
      fields: [
        { name: "Coaching", value: advice, inline: false }
      ]
    }
  });
});

// POST /coach/sector - Sector breakdown
router.post("/coach/sector", async (req: Request, res: Response) => {
  const { sectorNumber, track, car, game, discordId, steamId } = req.body;

  const model = getModel("coach-sector", steamId);
  let advice = "Unable to provide sector advice at this time.";

  if (model) {
    try {
      const systemPrompt = loadPrompt("coach_question");
      const payload = { type: "sector", sectorNumber, track, car, game, steamId };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      advice = lmResp.data.choices?.[0]?.message?.content ?? advice;
    } catch (err) {
      console.error("[coach/sector] LM call failed:", err);
    }
  }

  res.json({
    embed: {
      title: `📊 Sector ${sectorNumber} Breakdown`,
      description: `${track} - ${car}`,
      fields: [
        { name: "Analysis", value: advice, inline: false }
      ]
    }
  });
});

// POST /coach/style - Analyze driver style
router.post("/coach/style", async (req: Request, res: Response) => {
  const { discordId, steamId: bodySteamId } = req.body;

  let steamId = bodySteamId;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }

  // Get recent lap history for style analysis
  const recentLaps = await db.collection("laps")
    .find({ steamId })
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();

  const model = getModel("coach-style", steamId);
  let analysis = "Need more data to analyze driving style.";

  if (model && recentLaps.length >= 5) {
    try {
      const systemPrompt = loadPrompt("coach_question");
      const lapSummary = recentLaps.map(l => ({ time_ms: l.lap_time_ms, track: l.track, car: l.car }));
      const payload = { type: "style", steamId, laps: lapSummary };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      analysis = lmResp.data.choices?.[0]?.message?.content ?? analysis;
    } catch (err) {
      console.error("[coach/style] LM call failed:", err);
    }
  }

  res.json({
    embed: {
      title: "🏎️ Driving Style Analysis",
      description: `Based on ${recentLaps.length} recent laps`,
      fields: [
        { name: "Style Profile", value: analysis, inline: false }
      ]
    }
  });
});

// ==================================================================
// PROGRESSION ENDPOINTS
// ==================================================================

// GET /achievements - Show unlocked achievements
router.get("/achievements", async (req: Request, res: Response) => {
  const { discordId, steamId: querySteamId } = req.query;
  
  let steamId = querySteamId as string;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }
  if (!steamId) return res.status(400).json({ error: "steamId or discordId required" });

  const achievements = await db.collection("achievements")
    .find({ steamId })
    .sort({ unlockedAt: -1 })
    .toArray();

  if (achievements.length === 0) {
    return res.json({ embed: { title: "🏅 Achievements", description: "No achievements unlocked yet. Keep racing!" } });
  }

  const achList = achievements.slice(0, 10).map(a => `• **${a.name}** - ${a.description || 'Unlocked!'}`).join("\n");

  res.json({
    embed: {
      title: `🏅 Achievements (${achievements.length})`,
      description: achList
    }
  });
});

// GET /progress - Driver progression summary
router.get("/progress", async (req: Request, res: Response) => {
  const { discordId, steamId: querySteamId } = req.query;
  
  let steamId = querySteamId as string;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }
  if (!steamId) return res.status(400).json({ error: "steamId or discordId required" });

  const totalLaps = await db.collection("laps").countDocuments({ steamId });
  const totalSetups = await db.collection("setups").countDocuments({ steamId });
  const achievements = await db.collection("achievements").countDocuments({ steamId });
  const uniqueTracks = await db.collection("laps").distinct("track", { steamId });
  const uniqueCars = await db.collection("laps").distinct("car", { steamId });

  res.json({
    embed: {
      title: "📈 Driver Progress",
      fields: [
        { name: "Total Laps", value: `${totalLaps}`, inline: true },
        { name: "Setups Saved", value: `${totalSetups}`, inline: true },
        { name: "Achievements", value: `${achievements}`, inline: true },
        { name: "Tracks Driven", value: `${uniqueTracks.length}`, inline: true },
        { name: "Cars Used", value: `${uniqueCars.length}`, inline: true }
      ]
    }
  });
});

// GET /quest - Current Cathedral quest
router.get("/quest", async (req: Request, res: Response) => {
  const { discordId, steamId: querySteamId } = req.query;
  
  let steamId = querySteamId as string;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }
  if (!steamId) return res.status(400).json({ error: "steamId or discordId required" });

  const quest = await db.collection("quests").findOne({ steamId, active: true });

  if (!quest) {
    // Generate a basic quest suggestion
    const totalLaps = await db.collection("laps").countDocuments({ steamId });
    const suggestedQuest = totalLaps < 10 
      ? "Complete 10 laps to begin your Cathedral journey"
      : totalLaps < 50 
        ? "Master consistency: Complete 5 laps within 0.5s of each other"
        : "Seek the perfect lap: Beat your personal best";

    return res.json({
      embed: {
        title: "🏛️ Cathedral Quest",
        description: suggestedQuest,
        fields: [
          { name: "Status", value: "Seeking new quest...", inline: true }
        ]
      }
    });
  }

  res.json({
    embed: {
      title: "🏛️ Cathedral Quest",
      description: quest.description,
      fields: [
        { name: "Objective", value: quest.objective, inline: false },
        { name: "Progress", value: `${quest.progress || 0}/${quest.target || 1}`, inline: true },
        { name: "Reward", value: quest.reward || "Glory", inline: true }
      ]
    }
  });
});

// ==================================================================
// SOCIAL ENDPOINTS
// ==================================================================

// GET /leaderboard - Top laps for track/car
router.get("/leaderboard", async (req: Request, res: Response) => {
  const { track, car, game, limit = "10" } = req.query;
  if (!track || !car) return res.status(400).json({ error: "track and car required" });

  const filter: any = { track, car };
  if (game) filter.game = game;

  const topLaps = await db.collection("laps")
    .find(filter)
    .sort({ lap_time_ms: 1 })
    .limit(Math.min(parseInt(limit as string) || 10, 25))
    .toArray();

  if (topLaps.length === 0) {
    return res.json({ embed: { title: "🏆 Leaderboard", description: `No laps recorded for ${track} - ${car}` } });
  }

  const leaderboard = topLaps.map((lap, i) => {
    const minutes = Math.floor(lap.lap_time_ms / 60000);
    const seconds = ((lap.lap_time_ms % 60000) / 1000).toFixed(3);
    const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`;
    return `${medal} ${minutes}:${seconds.padStart(6, '0')} - ${lap.steamId?.slice(-6) || 'Unknown'}`;
  }).join("\n");

  res.json({
    embed: {
      title: `🏆 Leaderboard: ${track}`,
      description: `Car: ${car}\n\n${leaderboard}`
    }
  });
});

// POST /rival/add - Add a rival
router.post("/rival/add", async (req: Request, res: Response) => {
  const { discordId, rivalDiscordId } = req.body;
  if (!discordId || !rivalDiscordId) {
    return res.status(400).json({ error: "discordId and rivalDiscordId required" });
  }

  await db.collection("rivals").updateOne(
    { discordId, rivalDiscordId },
    { $set: { discordId, rivalDiscordId, addedAt: new Date() } },
    { upsert: true }
  );

  res.json({
    embed: {
      title: "⚔️ Rival Added",
      description: `You are now tracking <@${rivalDiscordId}> as a rival!`
    }
  });
});

// POST /team/create - Create a team
router.post("/team/create", async (req: Request, res: Response) => {
  const { name, discordId, description } = req.body;
  if (!name || !discordId) {
    return res.status(400).json({ error: "name and discordId required" });
  }

  const existing = await db.collection("teams").findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } });
  if (existing) {
    return res.status(409).json({ error: "Team name already exists" });
  }

  await db.collection("teams").insertOne({
    name,
    ownerId: discordId,
    members: [discordId],
    description: description || "",
    createdAt: new Date()
  });

  res.json({
    embed: {
      title: "🏁 Team Created",
      description: `**${name}** has been established!`,
      fields: [
        { name: "Owner", value: `<@${discordId}>`, inline: true },
        { name: "Members", value: "1", inline: true }
      ]
    }
  });
});

// ==================================================================
// SYSTEM ENDPOINTS
// ==================================================================

// GET /debug - Health diagnostics
router.get("/debug", async (req: Request, res: Response) => {
  const diagnostics: any = {
    mongodb: "unknown",
    lmStudio: "unknown",
    lmLoadedModels: [],
    lmDownloadedModels: [],
    vram: "unknown",
    timestamp: new Date().toISOString()
  };

  // Check MongoDB
  try {
    await db.command({ ping: 1 });
    diagnostics.mongodb = "connected";
  } catch {
    diagnostics.mongodb = "disconnected";
  }

  // Check LM Studio via SDK
  try {
    // Check if we can connect and list models
    const downloaded = await (lms.llm as any).listDownloaded();
    const loaded = await lms.llm.listLoaded();
    
    diagnostics.lmStudio = "connected";
    diagnostics.lmDownloadedModels = downloaded.map((m: any) => m.path);
    diagnostics.lmLoadedModels = loaded.map((m: any) => m.path);

    // Attempt to get hardware status if available in this SDK version
    // (Falling back gracefully if not supported/available)
    try {
      // Note: SDK version 1.x might have different paths for hardware info
      // but listLoaded usually gives info about the models
      diagnostics.vram = "Available via LM Studio UI"; 
    } catch {}
  } catch (err: any) {
    diagnostics.lmStudio = `disconnected (${err.message})`;
  }

  // Recent errors
  const recentErrors = await db.collection("discordLogs")
    .find({ error: { $exists: true } })
    .sort({ ts: -1 })
    .limit(5)
    .toArray();

  res.json({
    embed: {
      title: "🔧 System Diagnostics (SDK Enabled)",
      fields: [
        { name: "MongoDB", value: diagnostics.mongodb, inline: true },
        { name: "LM Studio", value: diagnostics.lmStudio, inline: true },
        { name: "Loaded Models", value: diagnostics.lmLoadedModels.join(", ") || "None", inline: false },
        { name: "Recent Errors", value: recentErrors.length > 0 ? `${recentErrors.length} in log` : "None", inline: true },
        { name: "Timestamp", value: diagnostics.timestamp, inline: true }
      ]
    }
  });
});

// POST /router - Switch user's preferred model tier
router.post("/router", async (req: Request, res: Response) => {
  const { discordId, tier } = req.body;
  if (!discordId || !tier) {
    return res.status(400).json({ error: "discordId and tier required" });
  }

  const validTiers = Object.keys(MODEL_TIERS);
  if (!validTiers.includes(tier)) {
    return res.status(400).json({ 
      error: `Invalid tier. Choose from: ${validTiers.join(", ")}` 
    });
  }

  userModelPreference[discordId] = tier as keyof typeof MODEL_TIERS;

  res.json({
    embed: {
      title: "🔄 Model Tier Updated",
      description: `Your AI model tier is now: **${tier}**`,
      fields: [
        { name: "Model", value: MODEL_TIERS[tier as keyof typeof MODEL_TIERS], inline: true },
        { name: "Note", value: "This affects all AI-powered commands", inline: false }
      ]
    }
  });
});

// GET /status - Driver summary (existing, kept)
router.get("/status", async (req: Request, res: Response) => {
  const discordId = req.query.discordId as string;
  if (!discordId) return res.status(400).json({ error: "discordId required" });

  const lic = await db.collection("licenses").findOne({ discordId });
  const steamId = lic?.steamId ?? "unknown";

  const bestLap = await db.collection("laps").find({ steamId }).sort({ lap_time_ms: 1 }).limit(1).next();
  const totalSetups = await db.collection("setups").countDocuments({ steamId });
  const achievements = await db.collection("achievements").find({ steamId }).toArray();

  res.json({
    embed: {
      title: `Driver Status – ${steamId}`,
      fields: [
        { name: "Best Lap", value: bestLap ? `${Math.floor(bestLap.lap_time_ms / 60000)}:${((bestLap.lap_time_ms % 60000) / 1000).toFixed(3)}` : "N/A", inline: true },
        { name: "Total Setups", value: `${totalSetups}`, inline: true },
        { name: "Achievements", value: achievements.map((a) => a.name).join(", ") || "None", inline: false }
      ]
    }
  });
});

// ==================================================================
// MYTHIC ENDPOINTS
// ==================================================================

// GET /mythic/omen - Cryptic hint
router.get("/mythic/omen", async (req: Request, res: Response) => {
  const model = getModel("omen");
  let omen = { omen: "The Cathedral whispers secrets to the worthy...", symbol: "🔮", mystery_level: 3 };

  if (model) {
    try {
      const systemPrompt = loadPrompt("mythic");
      const lmResp = await callLM(model, systemPrompt, JSON.stringify({ type: "omen" }));
      const parsed = JSON.parse(lmResp.data.choices?.[0]?.message?.content || "{}");
      if (parsed.omen) omen = parsed;
    } catch (err) {
      console.error("[mythic/omen] LM call failed:", err);
    }
  }

  res.json({
    embed: {
      title: `${omen.symbol} Omen`,
      description: omen.omen,
      footer: { text: `Mystery Level: ${"★".repeat(omen.mystery_level)}${"☆".repeat(5 - omen.mystery_level)}` }
    }
  });
});

// POST /mythic/prophecy - Predict next milestone
router.post("/mythic/prophecy", async (req: Request, res: Response) => {
  const { discordId, steamId: bodySteamId } = req.body;

  let steamId = bodySteamId;
  if (!steamId && discordId) {
    const lic = await db.collection("licenses").findOne({ discordId });
    steamId = lic?.steamId;
  }

  const totalLaps = await db.collection("laps").countDocuments({ steamId });
  const model = getModel("prophecy");
  
  let prophecy = {
    prophecy: "Your path is shrouded... race more to reveal your destiny.",
    milestone_type: "mastery",
    timeframe: "distant",
    blessing: "May the Cathedral guide your wheel."
  };

  if (model) {
    try {
      const systemPrompt = loadPrompt("mythic");
      const payload = { type: "prophecy", steamId, totalLaps };
      const lmResp = await callLM(model, systemPrompt, JSON.stringify(payload));
      const parsed = JSON.parse(lmResp.data.choices?.[0]?.message?.content || "{}");
      if (parsed.prophecy) prophecy = parsed;
    } catch (err) {
      console.error("[mythic/prophecy] LM call failed:", err);
    }
  }

  res.json({
    embed: {
      title: "🔮 Prophecy",
      description: prophecy.prophecy,
      fields: [
        { name: "Milestone", value: prophecy.milestone_type, inline: true },
        { name: "Timeframe", value: prophecy.timeframe, inline: true },
        { name: "Blessing", value: prophecy.blessing, inline: false }
      ]
    }
  });
});

// POST /mythic/summon - Invoke a cathedral legend
router.post("/mythic/summon", async (req: Request, res: Response) => {
  const { entity = "mythkeeper" } = req.body;

  const model = getModel("summon");
  let summon = {
    entity: "The Mythkeeper",
    message: "You have called upon the Cathedral's guardian...",
    artifact: "A shard of ancient wisdom",
    parting_words: "Race with purpose, for the track remembers all."
  };

  if (model) {
    try {
      const systemPrompt = loadPrompt("mythic");
      const lmResp = await callLM(model, systemPrompt, JSON.stringify({ type: "summon", entity }));
      const parsed = JSON.parse(lmResp.data.choices?.[0]?.message?.content || "{}");
      if (parsed.entity) summon = parsed;
    } catch (err) {
      console.error("[mythic/summon] LM call failed:", err);
    }
  }

  res.json({
    embed: {
      title: `🏛️ ${summon.entity} Appears`,
      description: summon.message,
      fields: [
        { name: "Artifact Bestowed", value: summon.artifact, inline: false },
        { name: "Parting Words", value: summon.parting_words, inline: false }
      ]
    }
  });
});

export default router;

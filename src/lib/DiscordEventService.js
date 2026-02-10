/**
 * DiscordEventService.js
 * Cathedral-grade Discord integration for AI Prediction events
 * 
 * Features:
 * - Rich embed dispatch to #ai-predictions channel
 * - Anti-replay protection (timestamp validation)
 * - Reaction-based action hints
 * - Milestone celebration embeds
 */

/**
 * Milestone type to display info mapping
 */
const MILESTONE_THEMES = {
  prediction_beaten: {
    emoji: '🏆',
    title: 'NEW MILESTONE UNLOCKED',
    color: 0x5BC0DE, // Oracle Cyan
    mythos: 'The machine spoke, and the driver answered with a faster truth.'
  },
  prediction_accuracy: {
    emoji: '🎯',
    title: 'NEW MILESTONE UNLOCKED',
    color: 0x5BC0DE, // Oracle Cyan
    mythos: 'A synchronization of soul and silicon. Pace as prophecy.'
  },
  consistent_improvement: {
    emoji: '📈',
    title: 'NEW MILESTONE UNLOCKED',
    color: 0x5BC0DE, // Oracle Cyan
    mythos: 'Not a flash of speed, but a steady drumbeat of domination.'
  },
  prediction_master: {
    emoji: '👑',
    title: 'META-MILESTONE UNLOCKED: THE ARCHITECT',
    color: 0x9442BE, // Cathedral Purple
    mythos: 'The Cathedral has many rooms; they have mastered them all.'
  },
  adaptive_driver: {
    emoji: '🧩',
    title: 'META-MILESTONE UNLOCKED',
    color: 0x9442BE, // Cathedral Purple
    mythos: 'Speed is relative. Adaptability is absolute.'
  },
  prophet_slayer: {
    emoji: '🔮',
    title: 'LEGENDARY EVENT: THE PROPHET HAS BEEN SLAIN',
    color: 0xF39C12, // Prophet Amber
    mythos: 'They have found time in the impossible gap. They have slain the oracle\'s ceiling.'
  }
};

/**
 * Get Discord settings from localStorage
 */
function getDiscordSettings() {
  try {
    const stored = localStorage.getItem(DISCORD_SETTINGS_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('[DiscordEvent] Failed to load settings:', e);
  }
  return { webhookUrl: null, enabled: false };
}

/**
 * Save Discord settings
 */
export function saveDiscordSettings(settings) {
  try {
    localStorage.setItem(DISCORD_SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch (e) {
    console.error('[DiscordEvent] Failed to save settings:', e);
    return false;
  }
}

/**
 * Check if Discord integration is configured
 */
export function isDiscordConfigured() {
  const settings = getDiscordSettings();
  return settings.enabled && settings.webhookUrl;
}

/**
 * Dispatch a prediction to Discord via webhook
 */
export async function dispatchPrediction(prediction, driverName = 'Unknown Driver') {
  const settings = getDiscordSettings();
  
  if (!settings.enabled || !settings.webhookUrl) {
    console.log('[DiscordEvent] Discord not configured, skipping dispatch');
    return { success: false, reason: 'not_configured' };
  }
  
  // Validate timestamp (anti-replay: must be within 5 minutes)
  const predictionTime = new Date(prediction.timestamp).getTime();
  const now = Date.now();
  if (Math.abs(now - predictionTime) > 5 * 60 * 1000) {
    console.warn('[DiscordEvent] Prediction timestamp too old, rejecting');
    return { success: false, reason: 'timestamp_expired' };
  }
  
  // Build quality indicator
  const qualityEmoji = prediction.quality_score >= 90 ? '💠' : 
                       prediction.quality_score >= 70 ? '🟢' : 
                       prediction.quality_score >= 40 ? '🟡' : '🔴';
  
  // Build Discord embed
  const embed = {
    title: '🧠 AI PREDICTION MANIFEST',
    color: 0x9442BE, // Cathedral Purple
    timestamp: prediction.timestamp,
    footer: {
      text: `VAULT ID: ${prediction.id || 'UNCATALOGED'} | DDRE Prediction Engine`
    },
    fields: [
      {
        name: '👤 DRIVER',
        value: `**${driverName}**`,
        inline: true
      },
      {
        name: '🏎️ CAR',
        value: prediction.inputs.car || 'Unknown',
        inline: true
      },
      {
        name: '🏁 TRACK',
        value: prediction.inputs.track || 'Unknown',
        inline: true
      },
      {
        name: '🎯 PREDICTED LAP',
        value: `\`${prediction.predictions.most_likely || 'N/A'}\``,
        inline: true
      },
      {
        name: '📊 DATA PROVENANCE',
        value: `${qualityEmoji} ${prediction.quality_score}% Confidence`,
        inline: true
      },
      {
        name: '🌡️ CONDITIONS',
        value: `**${prediction.inputs.weather || 'Dry'}** | Track: ${prediction.inputs.track_temp}°C | Air: ${prediction.inputs.air_temp}°C`,
        inline: false
      },
      {
        name: '🔮 ORACLE COMMENTARY',
        value: `*"${prediction.confidence_narrative || 'No narrative available'}"*`,
        inline: false
      }
    ]
  };
  
  // Add prediction range if available
  if (prediction.predictions.conservative && prediction.predictions.optimistic) {
    embed.fields.push({
      name: '📈 PREDICTION RANGE',
      value: `Conservative: \`${prediction.predictions.conservative}\` | Optimistic: \`${prediction.predictions.optimistic}\``,
      inline: false
    });
  }
  
  // Add reaction hints as footer text
  embed.footer.text += ' | React: 🎯 Overlay | 🔁 Re-run | 📊 Compare | 🧠 Coach';
  
  try {
    const response = await fetch(settings.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'DDRE Prediction Oracle',
        avatar_url: 'https://raw.githubusercontent.com/danymat/DDRE/main/assets/icons/oracle-avatar.png',
        embeds: [embed]
      })
    });
    
    if (response.ok) {
      console.log('[DiscordEvent] Prediction dispatched to Discord');
      return { success: true };
    } else {
      console.error('[DiscordEvent] Discord webhook failed:', response.status);
      return { success: false, reason: 'webhook_error', status: response.status };
    }
  } catch (error) {
    console.error('[DiscordEvent] Failed to dispatch to Discord:', error);
    return { success: false, reason: 'network_error', error: error.message };
  }
}

/**
 * Dispatch a milestone unlock to Discord
 */
export async function dispatchMilestone(milestone, driverName = 'Unknown Driver') {
  const settings = getDiscordSettings();
  
  if (!settings.enabled || !settings.webhookUrl) {
    return { success: false, reason: 'not_configured' };
  }
  
  // Handle Archetype Alerts
  if (milestone.isArchetype) {
    return dispatchArchetype(milestone, driverName);
  }

  const theme = MILESTONE_THEMES[milestone.id] || {
    emoji: '🏅',
    title: 'MILESTONE UNLOCKED',
    color: 0x808080,
    mythos: 'A new record has been found in the Cathedral.'
  };
  
  const embed = {
    title: `${theme.emoji} ${theme.title}`,
    color: theme.color,
    description: `**${driverName}** has unlocked a new accolade!`,
    timestamp: new Date().toISOString(),
    fields: [
      {
        name: 'Badge',
        value: milestone.name,
        inline: true
      },
      {
        name: 'The Mythos',
        value: `*"${theme.mythos}"*`,
        inline: false
      }
    ],
    footer: {
      text: 'DDRE Milestone Engine | Hall of Fame'
    }
  };
  
  // Add delta info if available
  if (milestone.delta !== undefined) {
    embed.fields.push({
      name: '⚡ Record Delta',
      value: `\`${milestone.delta > 0 ? '-' : '+'}${Math.abs(milestone.delta).toFixed(3)}s\``,
      inline: true
    });
  }
  
  // Add track/car if available
  if (milestone.track) {
    embed.fields.push({
      name: '🏁 Circuit',
      value: milestone.track,
      inline: true
    });
  }
  
  try {
    const response = await fetch(settings.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'DDRE Hall of Fame',
        avatar_url: 'https://raw.githubusercontent.com/danymat/DDRE/main/assets/icons/fame-avatar.png',
        embeds: [embed]
      })
    });
    
    return { success: response.ok };
  } catch (error) {
    console.error('[DiscordEvent] Failed to dispatch milestone:', error);
    return { success: false, reason: 'network_error' };
  }
}

/**
 * Dispatch an archetype change to Discord
 */
export async function dispatchArchetype(archetype, driverName = 'Unknown Driver') {
  const settings = getDiscordSettings();
  
  const embed = {
    title: `💠 IDENTITY REVEALED: ${archetype.name.toUpperCase()}`,
    color: 0x9442BE, // Cathedral Purple
    description: `The Cathedral acknowledges the evolution of **${driverName}**.`,
    thumbnail: { url: 'https://raw.githubusercontent.com/danymat/DDRE/main/assets/icons/archetype-reveal.png' },
    fields: [
      {
        name: 'The Archetype',
        value: `${archetype.emoji} **${archetype.name}**`,
        inline: true
      },
      {
        name: 'Identity Profile',
        value: archetype.description,
        inline: false
      },
      {
        name: 'Sacred Proclamation',
        value: `*"${archetype.commentary}"*`,
        inline: false
      }
    ],
    footer: {
      text: 'DDRE Driver Growth System | Cathedral Mythos'
    }
  };

  try {
    await fetch(settings.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'DDRE Driver Growth',
        embeds: [embed]
      })
    });
    return { success: true };
  } catch (e) {
    return { success: false };
  }
}

export default {
  isDiscordConfigured,
  saveDiscordSettings,
  dispatchPrediction,
  dispatchMilestone,
  dispatchArchetype
};

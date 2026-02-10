#!/usr/bin/env node
import 'dotenv/config';
import { Client, GatewayIntentBits, Partials, EmbedBuilder, PermissionsBitField, Interaction } from 'discord.js';
import axios from 'axios';

const token = process.env.DISCORD_TOKEN;
const API_BASE_URL = process.env.DDRE_API_URL || 'http://localhost:8722/api/discord';

if (!token) {
  console.error('Missing DISCORD_TOKEN in .env');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  partials: [Partials.Channel]
});

// Helper to make requests to our API server
async function callApi(endpoint: string, method: 'GET' | 'POST', data?: any) {
  try {
    const config = {
      method,
      url: `${API_BASE_URL}${endpoint}`,
      data: method === 'POST' ? data : undefined,
      params: method === 'GET' ? data : undefined
    };
    const resp = await axios(config);
    return resp.data;
  } catch (err: any) {
    console.error(`[API Error] ${endpoint}:`, err.response?.data || err.message);
    throw new Error(err.response?.data?.error || 'Failed to communicate with API server');
  }
}

async function handleCommand(interaction: any) {
  const { commandName, options, user } = interaction;
  await interaction.deferReply({ ephemeral: commandName.includes('link') || commandName === 'debug' });

  try {
    let result: any;

    switch (commandName) {
      case 'pb':
        result = await callApi('/pb', 'GET', { discordId: user.id, track: options.getString('track'), car: options.getString('car') });
        break;
      case 'recentlaps':
        result = await callApi('/recentlaps', 'GET', { discordId: user.id, count: options.getInteger('count') });
        break;
      case 'comparelap':
        result = await callApi('/comparelap', 'POST', { discordId: user.id, time: options.getString('time'), game: options.getString('game'), track: options.getString('track'), car: options.getString('car') });
        break;
      case 'pace':
        result = await callApi('/pace', 'GET', { discordId: user.id, track: options.getString('track'), car: options.getString('car') });
        break;
      case 'setup':
        const sub = options.getSubcommand();
        if (sub === 'list') {
          result = await callApi('/setup/list', 'GET', { discordId: user.id });
        } else if (sub === 'diff') {
          result = await callApi('/setup/diff', 'POST', { id1: options.getString('id1'), id2: options.getString('id2') });
        } else if (sub === 'recommend') {
          result = await callApi('/setup/recommend', 'POST', { car: options.getString('car'), track: options.getString('track') });
        }
        break;
      case 'coach':
        const coachSub = options.getSubcommand();
        if (coachSub === 'turn') {
          result = await callApi('/coach/turn', 'POST', { discordId: user.id, turnNumber: options.getInteger('number'), track: options.getString('track') });
        } else if (coachSub === 'sector') {
          result = await callApi('/coach/sector', 'POST', { discordId: user.id, sectorNumber: options.getInteger('number'), track: options.getString('track') });
        } else if (coachSub === 'style') {
          result = await callApi('/coach/style', 'POST', { discordId: user.id });
        }
        break;
      case 'achievements':
        result = await callApi('/achievements', 'GET', { discordId: user.id });
        break;
      case 'progress':
        result = await callApi('/progress', 'GET', { discordId: user.id });
        break;
      case 'quest':
        result = await callApi('/quest', 'GET', { discordId: user.id });
        break;
      case 'leaderboard':
        result = await callApi('/leaderboard', 'GET', { track: options.getString('track'), car: options.getString('car') });
        break;
      case 'debug':
        result = await callApi('/debug', 'GET');
        break;
      case 'linksteam':
        result = await callApi('/linksteam', 'POST', { discordId: user.id, steamId: options.getString('steamid') });
        break;
      case 'unlinksteam':
        result = await callApi('/unlinksteam', 'POST', { discordId: user.id });
        break;
      case 'router':
        result = await callApi('/router', 'POST', { discordId: user.id, tier: options.getString('model') });
        break;
      case 'summon':
        result = await callApi('/mythic/summon', 'POST', { entity: options.getString('mythkeeper') });
        break;
      case 'omen':
        result = await callApi('/mythic/omen', 'GET');
        break;
      case 'prophecy':
        result = await callApi('/mythic/prophecy', 'POST', { discordId: user.id });
        break;
      default:
        return interaction.editReply('Command not implemented yet.');
    }

    if (result.embed) {
      const embed = new EmbedBuilder(result.embed);
      if (result.embed.color === undefined) embed.setColor(0x3b82f6);
      await interaction.editReply({ embeds: [embed] });
    } else if (result.content) {
      await interaction.editReply({ content: result.content });
    } else if (result.ok) {
      await interaction.editReply({ content: result.message || 'Action completed successfully.' });
    } else {
      await interaction.editReply({ content: 'Command completed, but no response format recognized.' });
    }

  } catch (err: any) {
    await interaction.editReply({ content: `❌ Error: ${err.message}` });
  }
}

client.on('interactionCreate', async (interaction: Interaction) => {
  if (!interaction.isChatInputCommand()) return;
  await handleCommand(interaction);
});

client.once('ready', () => {
  console.log(`✅ DDRE Discord Bot ready as ${client.user?.tag}`);
});

client.login(token).catch((err: any) => {
  console.error('❌ Discord login failed:', err.message);
  process.exit(1);
});

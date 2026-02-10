#!/usr/bin/env node
import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import * as fs from 'fs';
import * as path from 'path';

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;

if (!token || !clientId) {
  console.error('Missing DISCORD_TOKEN or DISCORD_CLIENT_ID in .env');
  process.exit(1);
}

const commandsPath = path.join(process.cwd(), 'discord-commands.json');
const commands = JSON.parse(fs.readFileSync(commandsPath, 'utf8'));

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
  try {
    console.log(`Started refreshing ${commands.length} application (/) commands.`);

    if (guildId) {
      // Guild-specific registration (instant update)
      await rest.put(
        Routes.applicationGuildCommands(clientId, guildId),
        { body: commands },
      );
      console.log(`Successfully reloaded commands for guild ${guildId}`);
    } else {
      // Global registration (can take up to an hour)
      await rest.put(
        Routes.applicationCommands(clientId),
        { body: commands },
      );
      console.log('Successfully reloaded application (/) commands globally.');
    }
  } catch (error: any) {
    console.error('Error registering commands:', error);
  }
})();

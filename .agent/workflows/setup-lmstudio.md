---
description: How to integrate the Cathedral with LM Studio for free local AI setups.
---

# 🏟️ Cathedral + LM Studio: Local AI Integration Guide

Follow these steps to enable the Cathedral's local engineering brain. This allows for unlimited AI setup generation with no subscription costs.

## 1. Install LM Studio
- Download and install **LM Studio** from [lmstudio.ai](https://lmstudio.ai/).
- Search for a Cathedral-recommended model (e.g., `Meta-Llama-3-8B-Instruct-GGUF` or `Mistral-7B-Instruct-v0.3-GGUF`).
- Download the **Q4_K_M** or **Q5_K_M** quantization for the best balance of speed and logic.

## 2. Configure the Local Server
- Click the **Local Server** icon (↔️) in the left sidebar of LM Studio.
- Ensure the **Server Port** is set to `1234`.
- Click **Start Server**.
- (Optional) Enable **CORS** if the Cathedral console shows connection errors.

## 3. Wire the Cathedral
- Open the **Cathedral (DDRE)**.
- Navigate to **Settings** > **LLM Settings**.
- Set the **Base URL** to: `http://localhost:1234` (The app handles the `/v1` suffix automatically).
- **Pro Tip**: You don't need to manually load the model in LM Studio anymore; the Cathedral will load the appropriate tier for each command automatically.
- Click **Add/Update Configuration**.

## 4. Verification
- Go to the **Analyze** tab.
- Click the **AI Analytics** spark icon on any setup card.
- If the Cathedral's "Thinking" spinner appears and your PC's fans spin up, you have successfully engaged the local engineering layer.

## 5. Discord Integration
The Cathedral now connects directly to Discord. This allows you to log laps, analyze setups, and get coaching advice directly from your server.

### Available Commands
Log into Discord and use the following commands:
- `/pb` — View your personal best laps
- `/lap` — Log a new lap and get AI commentary
- `/coach style` — Get a deep analysis of your driving style
- `/setup recommend` — Generate a baseline setup for any track/car
- `/debug` — Check the health of your LM Studio connection

### Hardware-Adaptive Model Tiers
The Cathedral intelligently routes commands based on your hardware capabilities:

| Tier | Model | Size | Requirements |
| :--- | :--- | :--- | :--- |
| **Tiny** | TinyLlama 1.1B | 1B | No GPU / 8GB RAM |
| **Light** | Qwen3 4B | 4B | Integrated GPU / 16GB RAM |
| **Balanced** | Deepseek R1 8B (MoE) | 8B | Mid GPU (8-12GB) |
| **Smart** | gpt-oss 20B | 20B | Good GPU (16GB) |
| **Power** | Nemotron 3 Nano 30B | 30B | High-end GPU (24GB) |
| **Full** | Seed Oss 36B | 36B | Enthusiast (32GB+) |

> [!TIP]
> Use `/router` in Discord to switch your active model tier. MoE (Mixture of Experts) models like Deepseek R1 provide the best balance of speed and logic.

### ⚙️ Bot Setup
1. Ensure `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, and `DISCORD_GUILD_ID` are set in your `.env`.
2. Register commands: `node electron/discord/discord-register.ts`
3. Launch the bot: `node electron/discord/discord-bot.ts`

---
🏛️🛡️🏎️ **The Cockpit is yours.**


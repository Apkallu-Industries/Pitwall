# Game_Template — Cathedral Standard Adapter

This folder defines the universal template for integrating new simulators into DDRE.

## Steps to Integrate a New Game

1. Copy this folder and rename it:
   `/backend/adapters/[GameName]/`

2. Fill in:
   - `template-structs.cjs` with the game's shared memory struct.
   - Update `source` in `template-normalizer.cjs` to the game code (e.g., 'acc').
   - Replace raw field mappings in `template-normalizer.cjs` with the game's actual fields.
   - Update identity extraction in `template-identity.cjs` if the game stores names differently.

3. Register the adapter in:
   `/backend/AdapterRegistry.cjs` (or wherever adapters are initialized).

4. Done — `SessionEngine`, `AchievementEngine`, and `DriverAcademy` will automatically consume the normalized frames.

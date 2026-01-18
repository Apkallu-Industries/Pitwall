# Cathedral Universal Command Contract (UCC) v1.0

This document defines the sovereign command schema for the **Universal Automation Framework (UAF)**. All simulator-specific executors must implement these commands to ensure Cathedral compliance.

## Command Structure
Commands are sent as JSON objects over `stdin` to the sidecar.

```json
{
  "command": "COMMAND_NAME",
  "params": {
    "key": "value"
  },
  "context": {
    "sim": "acc",
    "timestamp": 1705275600
  }
}
```

## Core Commands

### 🛞 Pitstop Management
| Command | Params | Description |
|---|---|---|
| `SET_PIT_FUEL` | `amount` (Liters) | Adjusts the fuel refill amount in the pit menu. |
| `SET_PIT_TYRES` | `compound` (String), `set` (Integer) | Selects tyre compound and set number. |
| `TOGGLE_REPAIRS` | `bodywork` (Bool), `suspension` (Bool) | Toggles repair selections in the MFD. |
| `EXECUTE_PITSTOP` | N/A | Confirms the pitstop plan (e.g., "Request Pit"). |

### 🏎️ In-Car Adjustments
| Command | Params | Description |
|---|---|---|
| `ADJUST_ABS` | `value` (Integer) | Sets Anti-lock Braking System level. |
| `ADJUST_TC` | `value` (Integer), `map` (Integer) | Sets Traction Control level/map. |
| `ADJUST_BIAS` | `value` (Float) | Adjusts Brake Bias percentage. |

### 📟 Menu Navigation
| Command | Params | Description |
|---|---|---|
| `OPEN_MFD` | `page` (String) | Opens a specific MFD page (e.g., "Pit", "Tyre"). |
| `CLOSE_MFD` | N/A | Closes any open MFD. |

## Simulator Implementation Matrix
| Game | Interaction Method | Status |
|---|---|---|
| **ACC** | AHK ImageSearch + KeySend | 🚧 Development |
| **iRacing** | Native Broadcast Messages | 📅 Planned |
| **PMR** | UDP/Memory Writing | 📅 Planned |
| **ACE** | Memory Writing | 📅 Planned |

# Sidecar Acknowledgement Protocol (SAP) v1.0

This protocol defines how actuators provide feedback to the Cathedral.

## Sidecar Output Format
All feedback must be printed to `stdout` as a JSON string prefixed with `SAP_EVENT:`.

```json
SAP_EVENT:{"command_id": "uuid", "status": "SUCCESS", "message": "Fuel set to 35L"}
```

## Status Codes

| Code | Meaning |
|---|---|
| `ACK` | Command received and added to queue. |
| `SUCCESS` | Command executed and verified. |
| `FAIL` | Command failed (e.g., menu not found). |
| `BLOCKED` | Command cannot execute (e.g., sim is paused or in-car MFD is busy). |
| `UNCERTAIN` | Command issued but state change could not be verified. |

## Implementation in AHK
```autohotkey
SAP_Event(id, status, msg) {
    global stdout
    payload := "{""id"": """ . id . """, ""status"": """ . status . """, ""msg"": """ . msg . """}"
    stdout.WriteLine("SAP_EVENT:" . payload)
    stdout.Read(0)
}
```

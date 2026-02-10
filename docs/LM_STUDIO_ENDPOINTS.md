# LM Studio API Endpoint Reference

**Last Updated**: 2026-02-08

## Quick Reference

| Purpose | Endpoint | Request Format |
|---------|----------|----------------|

| **Chat/Inference** (Use This) | `POST /v1/chat/completions` | OpenAI-compatible |
| List Models | `GET /v1/models` | OpenAI-compatible |
| Native Chat | `POST /api/v1/chat` | LM Studio native |
| Native Models | `GET /api/v1/models` | LM Studio native |

## Standard Endpoint: OpenAI-Compatible

All DDRE services should use the **OpenAI-compatible** endpoint for consistency:

```text
http://localhost:1234/v1/chat/completions
```

### Request Format

```json
{
  "model": "liquid/lfm2.5-1.2b",
  "messages": [
    { "role": "system", "content": "You are a race engineer..." },
    { "role": "user", "content": "Current telemetry: {...}" }
  ],
  "temperature": 0.7,
  "max_tokens": 150
}
```

### Response Format

```json
{
  "choices": [
    {
      "message": {
        "role": "assistant",
        "content": "Gap's closing. Push now."
      }
    }
  ]
}
```

## Files Using LM Studio

| File | Endpoint | Status |
|------|----------|--------|

| `backend/services/PitChiefAgent.cjs` | `/v1/chat/completions` | ✅ |
| `backend/services/ai-local-advisor.cjs` | `/v1/chat/completions` | ✅ |
| `iRacing/iRacing_Template/LMStudioBridge.cjs` | `/v1/chat/completions` | ✅ |
| `Game_Template/LMStudioBridge.cjs` | `/v1/chat/completions` | ✅ |
| `Game_Template/LMStudioOrchestrator.cjs` | `/v1/chat/completions` | ✅ |
| `electron/services/llmService.cjs` | `/v1/chat/completions` | ✅ |

## LM Studio Setup Requirements

1. **Start LM Studio** - Download from [lmstudio.ai](https://lmstudio.ai)
2. **Load a Model** - e.g., `liquid/lfm2.5-1.2b`
3. **Enable Server** - Click "Start Server" (default port: 1234)
4. **Verify** - Check `http://localhost:1234/v1/models` returns your model

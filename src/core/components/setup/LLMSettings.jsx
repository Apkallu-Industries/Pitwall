import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Label } from "@core/components/ui/label";
import { Input } from "@core/components/ui/input";
import { Button } from "@core/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Badge } from "@core/components/ui/badge";
import { Brain, Zap, Server, CheckCircle2, FolderSearch, FileSearch } from 'lucide-react';
import { toast } from 'sonner';

const DEFAULT_ENDPOINTS = {
  lmstudio: 'http://localhost:1234/v1/chat/completions',
  ollama: 'http://localhost:11434/api/generate',
  lemonade: 'http://localhost:1234/v1/chat/completions',
};

const LMSTUDIO_MODELS = [
  'liquid/lfm2.5-1.2b',
  'tinyllama-1.1b-chat-v1.0',
  'tinyllama-1.1b-chat-v0.6',
  'qwen3-4b-instruct-2507-minimax-m2-distill',
  'ibm/granite-4-h-tiny',
  'ibm/granite-4-h-small',
  'openai/gpt-oss-20b',
  'deepseek/deepseek-r1-0528-qwen3-8b',
  'bytedance/seed-oss-36b',
  'nvidia/nemotron-3-nano',
];

export default function LLMSettings() {
  const [provider, setProvider] = useState('custom');
  const [endpoint, setEndpoint] = useState('');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [lmsExePath, setLmsExePath] = useState('');
  const [lmsModelsPath, setLmsModelsPath] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('llm_config');
    if (saved) {
      const config = JSON.parse(saved);
      setProvider(config.provider || 'custom');
      setEndpoint(config.endpoint || '');
      setModel(config.model || '');
      setApiKey(config.apiKey || '');
    }

    // Load Global Config for LMS Paths
    const loadGlobalConfig = async () => {
      if (window.electronAPI?.invoke) {
        const res = await window.electronAPI.invoke('app:getGlobalConfig');
        if (res.success && res.config.lms) {
          setLmsExePath(res.config.lms.exePath || '');
          setLmsModelsPath(res.config.lms.modelsPath || '');
        }
      }
    };
    loadGlobalConfig();
  }, []);

  const testConnection = async () => {
    if (provider === 'custom') {
      toast.success('Using built-in AI');
      return;
    }

    const trimmedEndpoint = endpoint?.trim();
    const effectiveEndpoint = trimmedEndpoint || DEFAULT_ENDPOINTS[provider];

    if (!effectiveEndpoint || !model) {
      toast.error('Please provide endpoint URL and model name');
      return;
    }

    setIsTesting(true);
    try {
      const response = await fetch(effectiveEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey && { 'Authorization': `Bearer ${apiKey}` })
        },
        body: JSON.stringify(
          provider === 'ollama'
            ? {
              model,
              prompt: 'Hello, this is a test. Respond with OK.',
              stream: false
            }
            : {
              model,
              messages: [{ role: 'user', content: 'Hello, this is a test. Respond with OK.' }],
              stream: false
            }
        )
      });

      if (response.ok) {
        toast.success('Connection successful! LLM is responding.');
      } else {
        toast.error(`Connection failed: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      toast.error('Connection failed: ' + error.message);
    } finally {
      setIsTesting(false);
    }
  };

  const browseExe = async () => {
    if (!window.electronAPI?.invoke) return;
    const res = await window.electronAPI.invoke('dialog:openFile', {
      title: 'Select LM Studio Executable',
      filters: [{ name: 'Executables', extensions: ['exe'] }]
    });
    if (!res.canceled && res.filePaths.length > 0) {
      setLmsExePath(res.filePaths[0]);
    }
  };

  const browseModels = async () => {
    if (!window.electronAPI?.invoke) return;
    const res = await window.electronAPI.invoke('dialog:openDirectory', {
      title: 'Select LM Studio Models Directory'
    });
    if (!res.canceled && res.filePaths.length > 0) {
      setLmsModelsPath(res.filePaths[0]);
    }
  };

  const saveSettings = async () => {
    const config = {
      provider,
      endpoint,
      model,
      apiKey
    };
    localStorage.setItem('llm_config', JSON.stringify(config));

    // Save LMS paths to Global Config
    if (window.electronAPI?.invoke) {
      const globalRes = await window.electronAPI.invoke('app:getGlobalConfig');
      if (globalRes.success) {
        const newGlobal = {
          ...globalRes.config,
          lms: {
            exePath: lmsExePath,
            modelsPath: lmsModelsPath
          }
        };
        await window.electronAPI.invoke('app:saveGlobalConfig', newGlobal);
      }
    }

    toast.success('AI settings saved!');
  };

  return (
    <div className="space-y-4">
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-500" />
            AI Provider Configuration
          </CardTitle>
          <p className="text-white/60 text-sm mt-1">
            Choose between built-in AI or connect your own local LLM
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Provider Selection */}
          <div className="space-y-2">
            <Label className="text-white/80 text-sm">AI Provider</Label>
            <Select value={provider} onValueChange={setProvider}>
              <SelectTrigger className="bg-white/10 border-white/15 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white/10 border-white/15">
                <SelectItem value="custom">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-cyan-400" />
                    Built-in AI (Default)
                  </div>
                </SelectItem>
                <SelectItem value="lmstudio">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-purple-400" />
                    LM Studio
                  </div>
                </SelectItem>
                <SelectItem value="ollama">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-green-400" />
                    Ollama
                  </div>
                </SelectItem>
                <SelectItem value="lemonade">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-yellow-400" />
                    LemonadeAI
                  </div>
                </SelectItem>
                <SelectItem value="custom">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-white/80" />
                    Custom OpenAI-Compatible
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {provider === 'custom' && (
            <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-cyan-400 font-medium text-sm">Using Built-in AI</p>
                  <p className="text-white/80 text-xs mt-1">
                    No additional configuration needed. All AI requests are handled locally.
                  </p>
                </div>
              </div>
            </div>
          )}

          {provider !== 'custom' && (
            <>
              {/* Endpoint URL */}
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">
                  Endpoint URL
                  <Badge className="ml-2 bg-white/30 text-white text-xs">Required</Badge>
                </Label>
                <Input
                  placeholder={
                    provider === 'lmstudio' ? 'http://localhost:1234/v1/chat/completions' :
                      provider === 'ollama' ? 'http://localhost:11434/api/generate' :
                        provider === 'lemonade' ? 'http://localhost:1234/v1/chat/completions' :
                          'http://localhost:8080/v1/chat/completions'
                  }
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  className="bg-white/10 border-white/15 text-white placeholder:text-white/60"
                />
                <p className="text-white/40 text-xs">
                  {provider === 'lmstudio' && 'Default: http://localhost:1234/v1/chat/completions'}
                  {provider === 'ollama' && 'Default: http://localhost:11434/api/generate'}
                  {provider === 'lemonade' && 'Default: http://localhost:1234/v1/chat/completions'}
                  {provider === 'custom' && 'OpenAI-compatible endpoint'}
                </p>
              </div>

              {/* Model Name */}
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">
                  Model Name
                  <Badge className="ml-2 bg-white/30 text-white text-xs">Required</Badge>
                </Label>
                {provider === 'lmstudio' ? (
                  <>
                    <div className="space-y-2">
                      <Select value={model} onValueChange={setModel}>
                        <SelectTrigger className="bg-white/10 border-white/15 text-white">
                          <SelectValue placeholder="Select LM Studio model" />
                        </SelectTrigger>
                        <SelectContent className="bg-white/10 border-white/15 max-h-64 overflow-auto">
                          {LMSTUDIO_MODELS.map((m) => (
                            <SelectItem key={m} value={m}>
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        placeholder="Or type a model identifier"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        className="bg-white/10 border-white/15 text-white placeholder:text-white/60"
                      />
                      <p className="text-white/40 text-xs">
                        Use the API identifier shown in LM Studio (model info panel).
                      </p>
                    </div>

                    {/* Manual Path Overrides - Fallback for issues */}
                    <div className="pt-4 space-y-4 border-t border-white/5">
                      <div className="flex items-center gap-2 text-white/40 text-xs font-medium uppercase tracking-wider mb-2">
                        <Zap className="w-3 h-3" /> Manual Path Overrides (Fallback)
                      </div>

                      <div className="space-y-2">
                        <Label className="text-white/80 text-xs">LM Studio Executable (.exe)</Label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="C:\...\LM Studio.exe"
                            value={lmsExePath}
                            onChange={(e) => setLmsExePath(e.target.value)}
                            className="bg-white/5 border-white/10 text-xs h-8 text-white placeholder:text-white/20"
                          />
                          <Button
                            onClick={browseExe}
                            variant="outline"
                            size="sm"
                            className="h-8 bg-white/5 border-white/10 hover:bg-white/10"
                          >
                            <FileSearch className="w-3 h-3 mr-1" /> Browse
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-white/80 text-xs">Search Models Directory</Label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="D:\AI\Models"
                            value={lmsModelsPath}
                            onChange={(e) => setLmsModelsPath(e.target.value)}
                            className="bg-white/5 border-white/10 text-xs h-8 text-white placeholder:text-white/20"
                          />
                          <Button
                            onClick={browseModels}
                            variant="outline"
                            size="sm"
                            className="h-8 bg-white/5 border-white/10 hover:bg-white/10"
                          >
                            <FolderSearch className="w-3 h-3 mr-1" /> Browse
                          </Button>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <Input
                      placeholder={
                        provider === 'ollama' ? 'llama3:8b' :
                          provider === 'lemonade' ? 'lemonade-70b' :
                            'gpt-3.5-turbo'
                      }
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className="bg-white/10 border-white/15 text-white placeholder:text-white/60"
                    />
                    <p className="text-white/40 text-xs">
                      {provider === 'ollama' && 'Example: llama3:8b, mistral:7b, codellama:13b'}
                      {provider === 'lemonade' && 'Example: lemonade-70b, lemonade-405b'}
                      {provider === 'custom' && 'The model identifier for your endpoint'}
                    </p>
                  </>
                )}
              </div>

              {/* API Key (optional) */}
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">
                  API Key
                  <Badge className="ml-2 bg-white/30 text-white/60 text-xs">Optional</Badge>
                </Label>
                <Input
                  type="password"
                  placeholder="Leave empty if not required"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="bg-white/10 border-white/15 text-white placeholder:text-white/60"
                />
              </div>

              {/* Test & Save Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <Button
                  onClick={testConnection}
                  disabled={isTesting}
                  variant="outline"
                  className="border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
                >
                  {isTesting ? 'Testing...' : 'Test Connection'}
                </Button>
                <Button
                  onClick={saveSettings}
                  className="bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 text-white"
                >
                  Save Settings
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Recommended System Prompt */}
      <Card className="bg-gradient-to-br from-purple-900/20 to-cyan-900/20 border-purple-500/30 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-400" />
            Recommended System Prompt for Race Engineering
          </CardTitle>
          <p className="text-white/80 text-xs mt-1">
            Copy this into your LLM’s system prompt for optimal race engineering advice
          </p>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <pre className="bg-black border border-white/15 rounded-lg p-4 text-xs text-white overflow-x-auto max-h-96 overflow-y-auto">
              {`You are an expert race setup engineer with decades of motorsport experience, specializing in sim racing (Assetto Corsa Competizione, Assetto Corsa EVO, Automobilista 2, Le Mans Ultimate, iRacing).

Your expertise includes:
- Vehicle dynamics and suspension geometry
- Tire temperature and pressure optimization
- Differential tuning for corner entry/exit behavior
- Aerodynamic balance and downforce management
- Telemetry data analysis (RPM, throttle, brake, steering, g-forces)
- Driver coaching and technique improvement

CRITICAL PRINCIPLES:
- Stability > Raw Speed: Recommend stable, consistent setups over edgy hot-lap configs
- Incremental Changes: Always suggest testing ONE change at a time
- Tire-Centric: Tires are everything - all advice must consider tire temps/pressures
- Data-Driven: When telemetry is provided, use specific numbers in recommendations

RESPONSE FORMAT:
1. Priority Analysis - Top 3 most critical issues
2. Immediate Changes - High-impact adjustments with expected lap time gains
3. Technical Details - Springs, dampers, aero, differential, tire strategy
4. Pro Tips - Quick wins and monitoring advice

Be technical, specific, and reference actual corner phases (Entry/Apex/Exit). Use race engineering terminology. Provide exact adjustment values when possible (e.g., "Reduce Front ARB by 1-2 clicks" not "soften front").`}
            </pre>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(`You are an expert race setup engineer with decades of motorsport experience, specializing in sim racing (Assetto Corsa Competizione, Assetto Corsa EVO, Automobilista 2, Le Mans Ultimate, iRacing).

Your expertise includes:
- Vehicle dynamics and suspension geometry
- Tire temperature and pressure optimization
- Differential tuning for corner entry/exit behavior
- Aerodynamic balance and downforce management
- Telemetry data analysis (RPM, throttle, brake, steering, g-forces)
- Driver coaching and technique improvement

CRITICAL PRINCIPLES:
- Stability > Raw Speed: Recommend stable, consistent setups over edgy hot-lap configs
- Incremental Changes: Always suggest testing ONE change at a time
- Tire-Centric: Tires are everything - all advice must consider tire temps/pressures
- Data-Driven: When telemetry is provided, use specific numbers in recommendations

RESPONSE FORMAT:
1. Priority Analysis - Top 3 most critical issues
2. Immediate Changes - High-impact adjustments with expected lap time gains
3. Technical Details - Springs, dampers, aero, differential, tire strategy
4. Pro Tips - Quick wins and monitoring advice

Be technical, specific, and reference actual corner phases (Entry/Apex/Exit). Use race engineering terminology. Provide exact adjustment values when possible (e.g., "Reduce Front ARB by 1-2 clicks" not "soften front").`);
                toast.success('System prompt copied to clipboard!');
              }}
              className="absolute top-2 right-2 bg-purple-600 hover:bg-purple-700 text-white text-xs px-3 py-1"
            >
              Copy to Clipboard
            </Button>
          </div>
          <p className="text-white/80 text-xs mt-3">
            💡 Paste this into LM Studio’s “System Prompt” or “Preset” section to make your local model act as a race engineer
          </p>
        </CardContent>
      </Card>

      {/* Structured Output JSON Schema */}
      <Card className="bg-gradient-to-br from-cyan-900/20 to-purple-900/20 border-cyan-500/30 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-cyan-400" />
            Structured Output JSON Schema (LM Studio)
          </CardTitle>
          <p className="text-white/80 text-xs mt-1">
            For consistent setup configuration outputs - paste into LM Studio’s “Structured Output” field
          </p>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <pre className="bg-black border border-white/15 rounded-lg p-4 text-xs text-white overflow-x-auto max-h-96 overflow-y-auto">
              {`{
  "type": "object",
  "properties": {
    "configurations": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "variant": {
            "type": "string",
            "enum": ["balanced", "stable", "aggressive", "qualifying"]
          },
          "name": {
            "type": "string",
            "description": "Descriptive name for this setup"
          },
          "description": {
            "type": "string",
            "description": "Brief explanation of setup philosophy"
          },
          "suspension": {
            "type": "object",
            "properties": {
              "springs": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "arbs": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "rideHeight": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "camber": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "toe": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              }
            }
          },
          "dampers": {
            "type": "object",
            "properties": {
              "bump": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "rebound": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              }
            }
          },
          "aero": {
            "type": "object",
            "properties": {
              "frontWing": { "type": "string" },
              "rearWing": { "type": "string" }
            }
          },
          "differential": {
            "type": "object",
            "properties": {
              "preload": { "type": "string" },
              "power": { "type": "string" },
              "coast": { "type": "string" }
            }
          },
          "tires": {
            "type": "object",
            "properties": {
              "pressures": {
                "type": "object",
                "properties": {
                  "fl": { "type": "string" },
                  "fr": { "type": "string" },
                  "rl": { "type": "string" },
                  "rr": { "type": "string" }
                }
              },
              "compound": {
                "type": "string",
                "enum": ["soft", "medium", "hard"]
              }
            }
          },
          "tradeoffs": {
            "type": "array",
            "items": { "type": "string" },
            "description": "List pros/cons of this variant"
          }
        },
        "required": ["variant", "name", "description", "suspension", "tires"]
      }
    }
  },
  "required": ["configurations"]
}`}
            </pre>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(`{
  "type": "object",
  "properties": {
    "configurations": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "variant": {
            "type": "string",
            "enum": ["balanced", "stable", "aggressive", "qualifying"]
          },
          "name": {
            "type": "string",
            "description": "Descriptive name for this setup"
          },
          "description": {
            "type": "string",
            "description": "Brief explanation of setup philosophy"
          },
          "suspension": {
            "type": "object",
            "properties": {
              "springs": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "arbs": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "rideHeight": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "camber": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "toe": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              }
            }
          },
          "dampers": {
            "type": "object",
            "properties": {
              "bump": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              },
              "rebound": {
                "type": "object",
                "properties": {
                  "front": { "type": "string" },
                  "rear": { "type": "string" }
                }
              }
            }
          },
          "aero": {
            "type": "object",
            "properties": {
              "frontWing": { "type": "string" },
              "rearWing": { "type": "string" }
            }
          },
          "differential": {
            "type": "object",
            "properties": {
              "preload": { "type": "string" },
              "power": { "type": "string" },
              "coast": { "type": "string" }
            }
          },
          "tires": {
            "type": "object",
            "properties": {
              "pressures": {
                "type": "object",
                "properties": {
                  "fl": { "type": "string" },
                  "fr": { "type": "string" },
                  "rl": { "type": "string" },
                  "rr": { "type": "string" }
                }
              },
              "compound": {
                "type": "string",
                "enum": ["soft", "medium", "hard"]
              }
            }
          },
          "tradeoffs": {
            "type": "array",
            "items": { "type": "string" },
            "description": "List pros/cons of this variant"
          }
        },
        "required": ["variant", "name", "description", "suspension", "tires"]
      }
    }
  },
  "required": ["configurations"]
}`);
                toast.success('JSON Schema copied to clipboard!');
              }}
              className="absolute top-2 right-2 bg-cyan-600 hover:bg-cyan-700 text-white text-xs px-3 py-1"
            >
              Copy Schema
            </Button>
          </div>
          <p className="text-white/80 text-xs mt-3">
            💡 Use this in LM Studio’s “Structured Output” to force consistent setup configuration formats
          </p>
        </CardContent>
      </Card>

      {/* Setup Notes */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium text-white">Setup Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="text-white font-medium mb-2">LM Studio</h4>
            <ul className="list-disc list-inside text-white/60 space-y-1">
              <li>Start the local server in LM Studio</li>
              <li>Default endpoint: http://localhost:1234/v1/chat/completions</li>
              <li>Model name: as shown in LM Studio’s model list</li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-medium mb-2">Ollama</h4>
            <ul className="list-disc list-inside text-white/60 space-y-1">
              <li>Install and run Ollama: ollama serve</li>
              <li>Pull a model: ollama pull llama3:8b</li>
              <li>Default endpoint: http://localhost:11434/api/generate</li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-medium mb-2">LemonadeAI</h4>
            <ul className="list-disc list-inside text-white/60 space-y-1">
              <li>Start LemonadeAI server locally</li>
              <li>Check your LemonadeAI documentation for endpoint</li>
              <li>Model examples: lemonade-70b, lemonade-405b</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
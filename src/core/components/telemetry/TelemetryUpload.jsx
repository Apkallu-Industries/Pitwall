import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Upload, FileText, Loader2, CheckCircle2, Trophy, Brain } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import { toast } from 'sonner';
import { SessionDNAAnalyzer } from '@/lib/session-dna-analyzer';

export default function TelemetryUpload({ setupSessionId, onUploadComplete, steamId, compact = false, className = "" }) {
  const [uploading, setUploading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [file, setFile] = useState(null);
  const [schemaFile, setSchemaFile] = useState(null);
  const [lastTelemetry, setLastTelemetry] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const handleSchemaFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setSchemaFile(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error('Please select a file');
      return;
    }

    setUploading(true);
    
    try {
      // Upload main file
      const { file_url } = await apiClient.integrations.Core.UploadFile({ file });
      
      // Upload schema file if provided
      let schema_url = null;
      let schemaData = null;
      if (schemaFile) {
        const schemaUpload = await apiClient.integrations.Core.UploadFile({ file: schemaFile });
        schema_url = schemaUpload.file_url;
        
        // Parse .id schema
        const schemaResponse = await fetch('/api/parse-id-schema', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file_url: schema_url })
        });
        
        schemaData = await schemaResponse.json();
        if (schemaData.error) {
          toast.error(`Schema parse error: ${schemaData.error}`);
        } else {
          toast.success(`Schema loaded: ${schemaData.channelCount} channels detected`);
        }
      }
      
      setParsing(true);
      setUploading(false);

      // Parse telemetry
      const parseResponse = await fetch('/api/parse-telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_url,
          file_type: file.name.toLowerCase().endsWith('.ld') ? 'motec_ld' : 
                    file.name.toLowerCase().endsWith('.ldx') ? 'motec_ldx' : 'csv',
          schema: schemaData?.schema
        })
      });

      const parseData = await parseResponse.json();

      if (parseData.error) {
        toast.error(parseData.error);
        setParsing(false);
        return;
      }

      // Use AI to identify track and car from telemetry data
      toast.info('Analyzing telemetry metadata...');
      const stats = parseData.statistics?.channels || {};
      const availableChannels = parseData.statistics?.availableChannels || [];
      
      const identificationPrompt = `Analyze this racing telemetry data and identify the track name and car model.

**Available Telemetry Channels:** ${availableChannels.join(', ')}

**Key Statistics:**
${Object.entries(stats).slice(0, 10).map(([channel, data]) => 
  `- ${channel}: Min: ${data.min?.toFixed(1)}, Avg: ${data.avg?.toFixed(1)}, Max: ${data.max?.toFixed(1)}`
).join('\n')}

**File Name:** ${file.name}

Based on this data, identify:
1. **Track/Circuit Name** - Full official name (e.g., "Spa-Francorchamps", "Monza", "Silverstone - Grand Prix")
2. **Car Model** - Specific car name (e.g., "BMW M4 GT3", "Porsche 911 GT3 R", "Ferrari 488 GT3")

Analyze:
- Max speed indicates car class (GT3: ~280-310 km/h, GT4: ~240-270 km/h, LMP: 320+ km/h)
- RPM range indicates engine type
- File name may contain hints
- Channel names may indicate simulator

Return ONLY a JSON object, no other text:
{
  "track_name": "Full Track Name",
  "car_name": "Full Car Model Name",
  "confidence": "high/medium/low",
  "game": "acevo/acc/pmr/lmu/iracing"
}`;

      let trackName = 'Unknown Track';
      let carName = 'Unknown Car';
      let gameType = 'acevo';
      
      try {
        const aiResult = await apiClient.integrations.Core.InvokeLLM({
          prompt: identificationPrompt,
          response_json_schema: {
            type: "object",
            properties: {
              track_name: { type: "string" },
              car_name: { type: "string" },
              confidence: { type: "string" },
              game: { type: "string" }
            },
            required: ["track_name", "car_name"]
          }
        });
        
        trackName = aiResult.track_name || trackName;
        carName = aiResult.car_name || carName;
        gameType = aiResult.game || gameType;
        
        if (aiResult.confidence === 'high') {
          toast.success(`Detected: ${carName} at ${trackName}`);
        } else {
          toast.info(`Best guess: ${carName} at ${trackName}`);
        }
      } catch (error) {
        console.error('AI identification failed:', error);
        toast.warning('Could not auto-detect track/car - using defaults');
      }

      // Extract lap time from statistics if available
      const lapTime = parseData.statistics?.bestLapTime 
        ? `${Math.floor(parseData.statistics.bestLapTime / 60)}:${(parseData.statistics.bestLapTime % 60).toFixed(3).padStart(6, '0')}`
        : null;

      // Save telemetry session with AI-identified data
      const telemetrySession = await apiClient.entities.TelemetrySession.create({
        setup_session_id: setupSessionId,
        file_url,
        file_name: file.name,
        file_type: file.name.toLowerCase().endsWith('.ld') ? 'motec_ld' : 
                  file.name.toLowerCase().endsWith('.ldx') ? 'motec_ldx' : 'csv',
        parsed_data: parseData.parsed_data,
        statistics: parseData.statistics,
        schema_url,
        schema_data: schemaData?.schema,
        track_name: trackName,
        car_name: carName,
        lap_time: lapTime
      });

      toast.success('Telemetry uploaded and parsed successfully!');
      setLastTelemetry(telemetrySession);
      
      // Generate DNA snapshot from telemetry
      if (parseData.parsed_data && parseData.parsed_data.length > 100 && steamId) {
        toast.info('Analyzing your driving DNA...');
        try {
          const dnaResult = SessionDNAAnalyzer.analyzeSession(parseData.parsed_data, {
            sessionId: setupSessionId,
            track: trackName,
            car: carName,
            conditions: 'dry',
            sessionType: 'practice'
          });

          if (dnaResult.hasSnapshot && window.electronAPI) {
            // Save DNA snapshot to session
            await window.electronAPI.dna.updateSnapshot(setupSessionId, dnaResult.snapshot);
            toast.success('🧬 DNA snapshot generated and saved');
          }
        } catch (dnaError) {
          console.error('DNA analysis failed:', dnaError);
          // Don't fail the upload if DNA analysis fails
        }
      }
      
      onUploadComplete(telemetrySession);
      setFile(null);
      setSchemaFile(null);
    } catch (error) {
      toast.error('Failed to upload telemetry');
      console.error(error);
    } finally {
      setUploading(false);
      setParsing(false);
    }
  };

  const handleSubmitToLeaderboard = async () => {
    if (!lastTelemetry) return;
    
    try {
      // Parse lap time from telemetry
      const lapTimeStr = lastTelemetry.lap_time || '0:00.000';
      const [minutes, seconds] = lapTimeStr.split(':');
      const lapTimeMs = (parseInt(minutes) * 60 + parseFloat(seconds)) * 1000;
      
      // Determine car class from statistics
      let carClass = 'Unknown';
      const maxSpeed = lastTelemetry.statistics?.channels?.speed?.max || 0;
      if (maxSpeed > 320) carClass = 'LMP/Hypercar';
      else if (maxSpeed > 280) carClass = 'GT3';
      else if (maxSpeed > 240) carClass = 'GT4';
      else if (maxSpeed > 200) carClass = 'Touring';
      
      await apiClient.entities.Leaderboard.create({
        game: lastTelemetry.game || 'acevo',
        track_name: lastTelemetry.track_name || 'Unknown Track',
        car_name: lastTelemetry.car_name || 'Unknown Car',
        car_class: carClass,
        lap_time_ms: lapTimeMs,
        lap_time_display: lapTimeStr,
        telemetry_session_id: lastTelemetry.id,
        session_type: 'practice',
        weather: 'dry'
      });
      
      toast.success('Lap time submitted to leaderboard!');
      setLastTelemetry(null);
    } catch (error) {
      toast.error('Failed to submit to leaderboard');
    }
  };

  // Compact mode for Dashboard
  if (compact) {
    return (
      <Card className={`flex flex-col h-full bg-white/5/50 border border-white/10 backdrop-blur overflow-hidden ${className}`}>
        <div className="px-3 py-2 flex flex-col gap-2 h-full justify-center">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-amber-500/20">
              <Upload className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <span className="text-xs font-medium text-white whitespace-nowrap">Telemetry</span>
            <div className="flex-1 min-w-0">
              <Input
                type="file"
                accept=".csv,.ld,.ldx,.bin,.dat"
                onChange={handleFileChange}
                className="h-7 text-[10px] bg-white/10 border-white/15 text-white file:bg-white/30 file:text-white file:border-0 file:mr-2 file:px-2 file:py-0 file:h-full"
              />
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-cyan-500/20">
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <span className="text-xs font-medium text-white whitespace-nowrap">Schema</span>
            <div className="flex-1 min-w-0">
              <Input
                type="file"
                accept=".id"
                onChange={handleSchemaFileChange}
                className="h-7 text-[10px] bg-white/10 border-white/15 text-white file:bg-white/30 file:text-white file:border-0 file:mr-2 file:px-2 file:py-0 file:h-full"
              />
            </div>
            <Button
              onClick={handleUpload}
              disabled={!file || uploading || parsing}
              size="sm"
              className="h-7 px-3 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
            >
              {uploading || parsing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                "PARSE"
              )}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className={`bg-white/5/50 border-white/10 backdrop-blur ${className}`}>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Upload className="w-5 h-5 text-amber-500" />
          Upload Telemetry Data
        </CardTitle>
        <CardDescription className="text-white/80">
          Upload MoTeC CSV export or standard telemetry CSV file
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label className="text-white/80 text-sm">Telemetry Data File</Label>
          <Input
            type="file"
            accept=".csv,.ld,.ldx,.bin,.dat"
            onChange={handleFileChange}
            className="bg-white/10 border-white/15 text-white file:bg-white/30 file:text-white file:border-0 file:mr-4"
          />
        </div>

        {file && (
          <div className="flex items-center gap-2 p-3 bg-white/10/30 rounded-lg border border-white/15">
            <FileText className="w-4 h-4 text-amber-500" />
            <span className="text-sm text-white">{file.name}</span>
            <span className="text-xs text-white/60 ml-auto">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </span>
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-white/80 text-sm">Schema File (.id) - Optional</Label>
          <Input
            type="file"
            accept=".id"
            onChange={handleSchemaFileChange}
            className="bg-white/10 border-white/15 text-white file:bg-white/30 file:text-white file:border-0 file:mr-4"
          />
          <p className="text-xs text-white/60">Required for binary telemetry formats (.bin, .dat, .ld)</p>
        </div>

        {schemaFile && (
          <div className="flex items-center gap-2 p-3 bg-cyan-500/10 rounded-lg border border-cyan-500/30">
            <CheckCircle2 className="w-4 h-4 text-cyan-400" />
            <span className="text-sm text-cyan-300">{schemaFile.name}</span>
            <span className="text-xs text-cyan-500 ml-auto">Schema</span>
          </div>
        )}

        <Button
          onClick={handleUpload}
          disabled={!file || uploading || parsing}
          className="w-full bg-amber-600 hover:bg-amber-700 text-white"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Uploading...
            </>
          ) : parsing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Parsing Data...
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 mr-2" />
              Upload & Parse
            </>
          )}
        </Button>

        <div className="text-xs text-white/60 space-y-1">
          <p>• <strong className="text-white/80">CSV:</strong> Direct upload, no schema needed</p>
          <p>• <strong className="text-white/80">Binary (.bin, .dat, .ld):</strong> Upload .id schema file + data file</p>
          <p>• <strong className="text-white/80">.id schema:</strong> Defines packet structure, channels, types, offsets</p>
          <p>• Include channels: Speed, RPM, Throttle, Brake, Steering, Tire Temps, G-Forces</p>
          <p>• Max file size: 50MB</p>
        </div>

        {lastTelemetry && (
          <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
            <p className="text-amber-400 text-sm font-medium mb-2">Submit to Leaderboard?</p>
            <p className="text-white/80 text-xs mb-3">
              Lap: {lastTelemetry.lap_time} • {lastTelemetry.track_name}
            </p>
            <Button
              onClick={handleSubmitToLeaderboard}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white"
              size="sm"
            >
              <Trophy className="w-4 h-4 mr-2" />
              Submit to Leaderboard
            </Button>
          </div>
        )}
        </CardContent>
        </Card>
        );
        }
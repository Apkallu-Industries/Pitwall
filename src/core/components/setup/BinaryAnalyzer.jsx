import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Badge } from "@core/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { Progress } from "@core/components/ui/progress";
import { 
  Search, 
  FileSearch, 
  GitCompare, 
  Layers,
  AlertCircle,
  CheckCircle,
  Info,
  MousePointerClick,
  Wand2,
  Plus,
  Trash2,
  Save,
  Lock
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/api/apiClient';
import HexEditorView from './HexEditorView';
import ValidationLog from './ValidationLog';
import FieldStatusBadge from './FieldStatusBadge';
import BinaryFingerprintView from './BinaryFingerprintView';
import SchemaEvolutionPanel from './SchemaEvolutionPanel';
import BinarySimilarityHeatmap from './BinarySimilarityHeatmap';

export default function BinaryAnalyzer() {
  const [file1, setFile1] = useState(null);
  const [file2, setFile2] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [activePhase, setActivePhase] = useState('inspect');
  const [mappingMode, setMappingMode] = useState(false);
  const [selectedRanges, setSelectedRanges] = useState([]);
  const [mappedFields, setMappedFields] = useState([]);
  const [lockedFields, setLockedFields] = useState([]);
  const [buffer1Data, setBuffer1Data] = useState(null);
  const [phaseProgress, setPhaseProgress] = useState(0);
  const [validationHistory, setValidationHistory] = useState([]);
  const [currentFingerprint, setCurrentFingerprint] = useState(null);

  const analyzeFile = async (phase) => {
    if (!file1) {
      toast.error('Please select a setup file');
      return;
    }

    if ((phase === 'diff' || phase === 'validate') && !file2) {
      toast.error(`${phase} phase requires two files`);
      return;
    }

    setIsAnalyzing(true);
    setActivePhase(phase);
    setPhaseProgress(0);

    try {
      // Read buffer for hex editor
      if (!buffer1Data && file1) {
        const arrayBuffer = await file1.arrayBuffer();
        setBuffer1Data(new Uint8Array(arrayBuffer));
        
        // Generate fingerprint on first analysis
        if (phase === 'inspect') {
          generateFingerprint(file1);
        }
      }

      // Simulate progress
      const progressInterval = setInterval(() => {
        setPhaseProgress(prev => Math.min(prev + 15, 90));
      }, 200);

      const formData = new FormData();
      formData.append('phase', phase);
      formData.append('file1', file1);
      if (file2) formData.append('file2', file2);
      if (lockedFields.length > 0) {
        formData.append('lockedFields', JSON.stringify(lockedFields));
      }

      const response = await apiClient.functions.invoke('analyze-binary-setup', formData);

      clearInterval(progressInterval);
      setPhaseProgress(100);

      if (response.data.success) {
        setResults(response.data);
        toast.success(`Phase ${phase} complete`);
      } else {
        toast.error('Analysis failed');
      }
    } catch (error) {
      toast.error('Error: ' + error.message);
    } finally {
      setTimeout(() => {
        setIsAnalyzing(false);
        setPhaseProgress(0);
      }, 500);
    }
  };

  const addRangeSelection = (startOffset, endOffset, patternType = 'manual') => {
    // Check for overlaps
    const overlap = selectedRanges.find(r => 
      (startOffset >= r.startOffset && startOffset < r.endOffset) ||
      (endOffset > r.startOffset && endOffset <= r.endOffset)
    );
    
    if (overlap) {
      toast.error('Range overlaps with existing selection');
      return;
    }

    // Extract values from buffer
    const values = [];
    if (buffer1Data) {
      const view = new DataView(buffer1Data.buffer);
      for (let i = startOffset; i < endOffset && i + 4 <= buffer1Data.length; i += 4) {
        try {
          const float = view.getFloat32(i, true);
          if (Number.isFinite(float)) values.push(float.toFixed(2));
        } catch (e) {}
      }
    }

    const newRange = {
      id: Date.now(),
      startOffset,
      endOffset,
      patternType,
      suggestedType: null,
      suggestedName: null,
      values: values.slice(0, 4)
    };
    setSelectedRanges([...selectedRanges, newRange]);
    toast.success(`Range added: ${startOffset}-${endOffset}`);
  };

  const removeRange = (id) => {
    setSelectedRanges(selectedRanges.filter(r => r.id !== id));
  };

  const suggestFieldMapping = async () => {
    if (selectedRanges.length === 0) {
      toast.error('No ranges selected');
      return;
    }

    setIsAnalyzing(true);
    try {
      const prompt = `Analyze these byte ranges from a racing sim setup file and suggest field types and names:

File Size: ${results?.fileSize || 'unknown'}
Game Context: Racing simulator setup file (likely AC EVO, ACC, or similar)

Selected Ranges:
${selectedRanges.map(r => `
- Offset ${r.startOffset}-${r.endOffset} (${r.endOffset - r.startOffset} bytes)
  Pattern Type: ${r.patternType}
  Sample Values: ${r.values.join(', ')}
`).join('\n')}

For each range, suggest:
1. Field Type (float32, int32, int16, int8, enum, string)
2. Field Name (e.g., "front_left_tire_pressure", "front_camber", "rear_arb")
3. Confidence level (high/medium/low)
4. Reasoning

Return as JSON:
{
  "suggestions": [
    {
      "rangeId": <number>,
      "fieldType": "<type>",
      "fieldName": "<name>",
      "confidence": "<level>",
      "reasoning": "<explanation>"
    }
  ]
}`;

      const response = await apiClient.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  rangeId: { type: "number" },
                  fieldType: { type: "string" },
                  fieldName: { type: "string" },
                  confidence: { type: "string" },
                  reasoning: { type: "string" }
                }
              }
            }
          }
        }
      });

      // Update selected ranges with suggestions
      const updatedRanges = selectedRanges.map(range => {
        const suggestion = response.suggestions.find(s => s.rangeId === range.id);
        if (suggestion) {
          return {
            ...range,
            suggestedType: suggestion.fieldType,
            suggestedName: suggestion.fieldName,
            confidence: suggestion.confidence,
            reasoning: suggestion.reasoning
          };
        }
        return range;
      });

      setSelectedRanges(updatedRanges);
      toast.success('AI suggestions generated');
    } catch (error) {
      toast.error('Failed to generate suggestions: ' + error.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateFingerprint = async (file) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await apiClient.functions.invoke('generate-binary-fingerprint', formData);
      
      if (response.data.success) {
        setCurrentFingerprint(response.data);
        toast.success('Fingerprint generated');
      }
    } catch (error) {
      console.error('Fingerprint generation failed:', error);
    }
  };

  const saveFieldMapping = () => {
    const schema = selectedRanges
      .filter(r => r.suggestedType && r.suggestedName)
      .map(r => ({
        name: r.suggestedName,
        type: r.suggestedType,
        offset: r.startOffset,
        length: r.endOffset - r.startOffset,
        confidence: r.confidence,
        reasoning: r.reasoning
      }));

    const schemaJSON = JSON.stringify(schema, null, 2);
    const blob = new Blob([schemaJSON], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `setup_schema_${Date.now()}.json`;
    a.click();
    toast.success('Schema exported');
  };

  return (
    <div className="space-y-6">
      {/* Similarity Heatmap */}
      <BinarySimilarityHeatmap />

      {/* File Selection */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <FileSearch className="w-5 h-5 text-cyan-500" />
            Binary Setup Analyzer
            <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 ml-2">
              Cathedral Discipline
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-white/80 text-sm">Setup File 1</label>
              <Input
                type="file"
                accept=".carsetup,.setup,.bin"
                onChange={(e) => setFile1(e.target.files[0])}
                className="bg-white/10 border-white/15 text-white"
              />
              {file1 && (
                <p className="text-white/60 text-xs">{file1.name} ({file1.size} bytes)</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-white/80 text-sm">Setup File 2 (for diff)</label>
              <Input
                type="file"
                accept=".carsetup,.setup,.bin"
                onChange={(e) => setFile2(e.target.files[0])}
                className="bg-white/10 border-white/15 text-white"
              />
              {file2 && (
                <p className="text-white/60 text-xs">{file2.name} ({file2.size} bytes)</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {/* Phase Tabs */}
            <div className="flex gap-2 flex-wrap">
              <Button
                onClick={() => analyzeFile('inspect')}
                disabled={!file1 || isAnalyzing}
                variant={activePhase === 'inspect' ? 'default' : 'outline'}
                className={activePhase === 'inspect' ? 'bg-purple-600 hover:bg-purple-700' : 'border-purple-500/50 text-purple-400 hover:bg-purple-500/10'}
              >
                <Search className="w-4 h-4 mr-2" />
                Phase 0
              </Button>
              <Button
                onClick={() => analyzeFile('detect')}
                disabled={!file1 || isAnalyzing}
                variant={activePhase === 'detect' ? 'default' : 'outline'}
                className={activePhase === 'detect' ? 'bg-blue-600 hover:bg-blue-700' : 'border-blue-500/50 text-blue-400 hover:bg-blue-500/10'}
              >
                <Layers className="w-4 h-4 mr-2" />
                Phase 1
              </Button>
              <Button
                onClick={() => analyzeFile('diff')}
                disabled={!file1 || !file2 || isAnalyzing}
                variant={activePhase === 'diff' ? 'default' : 'outline'}
                className={activePhase === 'diff' ? 'bg-amber-600 hover:bg-amber-700' : 'border-amber-500/50 text-amber-400 hover:bg-amber-500/10'}
              >
                <GitCompare className="w-4 h-4 mr-2" />
                Phase 2
              </Button>
              <Button
                onClick={() => analyzeFile('schema')}
                disabled={!file1 || isAnalyzing}
                variant={activePhase === 'schema' ? 'default' : 'outline'}
                className={activePhase === 'schema' ? 'bg-green-600 hover:bg-green-700' : 'border-green-500/50 text-green-400 hover:bg-green-500/10'}
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Phase 3
              </Button>
              <Button
                onClick={() => analyzeFile('validate')}
                disabled={!file1 || !file2 || isAnalyzing}
                variant={activePhase === 'validate' ? 'default' : 'outline'}
                className={activePhase === 'validate' ? 'bg-cyan-600 hover:bg-cyan-700' : 'border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/10'}
              >
                <Lock className="w-4 h-4 mr-2" />
                Phase 4
              </Button>
              <Button
                onClick={() => analyzeFile('extract')}
                disabled={!file1 || isAnalyzing}
                variant={activePhase === 'extract' ? 'default' : 'outline'}
                className={activePhase === 'extract' ? 'bg-indigo-600 hover:bg-indigo-700' : 'border-indigo-500/50 text-indigo-400 hover:bg-indigo-500/10'}
              >
                <Save className="w-4 h-4 mr-2" />
                Phase 5
              </Button>
              <Button
                onClick={() => setMappingMode(!mappingMode)}
                disabled={!buffer1Data}
                variant={mappingMode ? "default" : "outline"}
                className={mappingMode ? "bg-purple-600 hover:bg-purple-700" : "border-purple-500/50 text-purple-400"}
              >
                <MousePointerClick className="w-4 h-4 mr-2" />
                Hex Editor
              </Button>
            </div>

            {/* Progress Bar */}
            {isAnalyzing && (
              <div className="space-y-2">
                <Progress value={phaseProgress} className="h-2" />
                <p className="text-white/60 text-xs">
                  Analyzing {activePhase}... {phaseProgress}%
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Hex Editor Mode */}
      {mappingMode && buffer1Data && (
        <Card className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border-purple-500/30 backdrop-blur">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <MousePointerClick className="w-5 h-5 text-purple-500" />
              Interactive Hex Editor
              {selectedRanges.length > 0 && (
                <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30">
                  {selectedRanges.length} ranges
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <HexEditorView 
              buffer={buffer1Data}
              onRangeSelect={addRangeSelection}
              selectedRanges={selectedRanges}
            />
          </CardContent>
        </Card>
      )}

      {/* Field Mapping Interface */}
      {mappingMode && selectedRanges.length > 0 && (
        <Card className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border-cyan-500/30 backdrop-blur">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <MousePointerClick className="w-5 h-5 text-cyan-500" />
              Interactive Field Mapping
              {selectedRanges.length > 0 && (
                <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
                  {selectedRanges.length} ranges selected
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Quick Add Patterns */}
            <div className="bg-white/10 rounded-lg p-4 space-y-3">
              <p className="text-white/80 text-sm font-medium">Quick Add from Detection:</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {results.candidateDetails?.pressures?.slice(0, 4).map((p, i) => (
                  <Button
                    key={i}
                    size="sm"
                    variant="outline"
                    onClick={() => addRangeSelection(p.offset, p.offset + 4, 'pressure')}
                    className="justify-start"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Pressure @{p.offset}
                  </Button>
                ))}
                {results.candidateDetails?.cambers?.slice(0, 4).map((c, i) => (
                  <Button
                    key={i}
                    size="sm"
                    variant="outline"
                    onClick={() => addRangeSelection(c.offset, c.offset + 4, 'camber')}
                    className="justify-start"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Camber @{c.offset}
                  </Button>
                ))}
              </div>
            </div>

            {/* Selected Ranges */}
            {selectedRanges.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-white/80 text-sm font-medium">Selected Byte Ranges:</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={suggestFieldMapping}
                      disabled={isAnalyzing}
                      className="bg-purple-600 hover:bg-purple-700"
                    >
                      <Wand2 className="w-4 h-4 mr-2" />
                      AI Suggest Fields
                    </Button>
                    <Button
                      size="sm"
                      onClick={saveFieldMapping}
                      disabled={!selectedRanges.some(r => r.suggestedType)}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Export Schema
                    </Button>
                  </div>
                </div>

                {selectedRanges.map((range) => (
                  <div
                    key={range.id}
                    className="bg-white/5/50 rounded-lg p-4 border border-white/15"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-xs">
                            {range.patternType}
                          </Badge>
                          <span className="text-white/80 text-xs font-mono">
                            Offset {range.startOffset}-{range.endOffset}
                          </span>
                          <span className="text-white/40 text-xs">
                            ({range.endOffset - range.startOffset} bytes)
                          </span>
                        </div>

                        {range.suggestedName && (
                          <div className="mt-2 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-cyan-400 font-medium text-sm">
                                {range.suggestedName}
                              </span>
                              <Badge className={`text-xs ${
                                range.confidence === 'high' ? 'bg-green-500/20 text-green-400' :
                                range.confidence === 'medium' ? 'bg-amber-500/20 text-amber-400' :
                                'bg-red-500/20 text-red-400'
                              }`}>
                                {range.confidence}
                              </Badge>
                            </div>
                            <p className="text-white/60 text-xs">
                              Type: <span className="text-purple-400">{range.suggestedType}</span>
                            </p>
                            {range.reasoning && (
                              <p className="text-white/40 text-xs italic mt-1">
                                {range.reasoning}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeRange(range.id)}
                        className="h-8 w-8 text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Binary Fingerprint */}
      {(currentFingerprint || buffer1Data) && (
        <BinaryFingerprintView currentFingerprint={currentFingerprint?.fingerprint} />
      )}

      {/* Schema Evolution Engine */}
      {currentFingerprint?.fingerprint && (
        <SchemaEvolutionPanel 
          fingerprintId={currentFingerprint.fingerprint.id}
          game={currentFingerprint.fingerprint.detected_game}
        />
      )}

      {/* Validation History */}
      {validationHistory.length > 0 && (
        <ValidationLog validations={validationHistory} />
      )}

      {/* Results */}
      {results && (
        <Card className="bg-white/5/50 border-white/10 backdrop-blur">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
                Results: Phase {activePhase}
              </CardTitle>
              <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
                {results.fileSize} bytes
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList className="bg-white/10">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="raw">Raw Data</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                {activePhase === 'inspect' && results.header && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/10 rounded-lg p-3">
                        <p className="text-white/60 text-xs mb-1">Magic Bytes</p>
                        <p className="text-white font-mono">{results.header.magicBytes}</p>
                      </div>
                      <div className="bg-white/10 rounded-lg p-3">
                        <p className="text-white/60 text-xs mb-1">Possible Version</p>
                        <p className="text-white font-mono">{results.header.possibleVersion}</p>
                      </div>
                    </div>
                    {results.header.strings.length > 0 && (
                      <div className="bg-white/10 rounded-lg p-3">
                        <p className="text-white/60 text-xs mb-2">Detected Strings</p>
                        {results.header.strings.map((s, i) => (
                          <div key={i} className="text-sm">
                            <span className="text-white/40">@{s.offset}:</span>{' '}
                            <span className="text-cyan-400">{s.value}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activePhase === 'detect' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-4 gap-3">
                      <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3">
                        <p className="text-purple-400 text-2xl font-bold">{results.totalFloats}</p>
                        <p className="text-white/60 text-xs">Floats Found</p>
                      </div>
                      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                        <p className="text-blue-400 text-2xl font-bold">{results.totalInts}</p>
                        <p className="text-white/60 text-xs">Integers Found</p>
                      </div>
                      <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3">
                        <p className="text-green-400 text-2xl font-bold">
                          {results.candidates?.possiblePressures || 0}
                        </p>
                        <p className="text-white/60 text-xs">Tire Pressures</p>
                      </div>
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                        <p className="text-amber-400 text-2xl font-bold">
                          {results.candidates?.possibleCambers || 0}
                        </p>
                        <p className="text-white/60 text-xs">Camber Values</p>
                      </div>
                    </div>
                  </div>
                )}

                {activePhase === 'diff' && results.significantChanges && (
                  <div className="space-y-3">
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="w-5 h-5 text-amber-400" />
                        <p className="text-white font-medium">
                          {results.totalDifferences} bytes changed ({results.percentChanged}%)
                        </p>
                      </div>
                      <p className="text-white/80 text-sm">
                        {results.significantChanges.length} significant changes detected
                      </p>
                    </div>

                    {/* Enhanced Diff View */}
                    <div className="space-y-2">
                      <p className="text-white/60 text-xs font-medium">Changed Offsets:</p>
                      {results.significantChanges.slice(0, 20).map((change, i) => (
                        <div key={i} className="bg-white/10 rounded-lg p-3 border-l-4 border-amber-500">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-amber-400 font-mono text-sm">
                              Offset {change.offset} ({change.hex})
                            </span>
                            {change.floatDelta && Math.abs(change.floatDelta) > 0.01 && (
                              <Badge className="bg-amber-500/20 text-amber-400 text-xs">
                                Δ {change.floatDelta.toFixed(3)}
                              </Badge>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            <div>
                              <p className="text-white/40 mb-1">File 1:</p>
                              <p className="text-red-400 font-mono">
                                Float: {change.float1?.toFixed(3) || 'N/A'}
                              </p>
                              <p className="text-white/60 font-mono">
                                Int: {change.int1}
                              </p>
                            </div>
                            <div>
                              <p className="text-white/40 mb-1">File 2:</p>
                              <p className="text-green-400 font-mono">
                                Float: {change.float2?.toFixed(3) || 'N/A'}
                              </p>
                              <p className="text-white/60 font-mono">
                                Int: {change.int2}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 pt-2 border-t border-white/15">
                            <p className="text-white/40 text-xs">Context:</p>
                            <p className="text-white/80 font-mono text-xs">{change.context}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activePhase === 'schema' && results.schema && (
                  <div className="space-y-3">
                    <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="w-5 h-5 text-green-400" />
                        <p className="text-white font-medium">
                          {results.detectedFields} field groups detected
                        </p>
                      </div>
                      <div className="space-y-2 mt-3">
                        {results.recommendations?.map((rec, i) => (
                          <p key={i} className="text-white/80 text-sm flex items-start gap-2">
                            <Info className="w-4 h-4 text-cyan-400 mt-0.5 flex-shrink-0" />
                            {rec}
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activePhase === 'validate' && results.validatedOffsets && (
                  <div className="space-y-3">
                    <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="w-5 h-5 text-cyan-400" />
                        <p className="text-white font-medium">
                          {results.validatedOffsets.length} offsets validated
                        </p>
                      </div>
                      <p className="text-white/80 text-sm">{results.recommendation}</p>
                    </div>
                    
                    {results.validatedOffsets.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-white/60 text-xs font-medium">Locked Fields:</p>
                          <Button
                            size="sm"
                            onClick={() => {
                              const newValidations = results.validatedOffsets.map(field => ({
                                fieldName: field.suggestedName,
                                offset: field.offset,
                                type: field.type,
                                originalValue: field.originalValue.toFixed(3),
                                modifiedValue: field.modifiedValue.toFixed(3),
                                delta: field.delta.toFixed(3),
                                originalFile: file1?.name || 'unknown',
                                modifiedFile: file2?.name || 'unknown',
                                timestamp: new Date().toISOString()
                              }));
                              setValidationHistory([...validationHistory, ...newValidations]);
                              setLockedFields([...lockedFields, ...results.validatedOffsets.map(f => ({
                                name: f.suggestedName,
                                offset: f.offset,
                                type: f.type,
                                phase: 'validated'
                              }))]);
                              toast.success(`${newValidations.length} fields locked`);
                            }}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            <Lock className="w-3 h-3 mr-1" />
                            Lock All Fields
                          </Button>
                        </div>
                        {results.validatedOffsets.map((field, i) => (
                          <div key={i} className="bg-white/10 rounded-lg p-3 border-l-4 border-green-500">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-green-400 font-mono text-sm">
                                {field.suggestedName}
                              </span>
                              <FieldStatusBadge phase="validated" size="sm" />
                            </div>
                            <div className="text-xs text-white/60 space-y-0.5">
                              <div>Offset: {field.offset} ({field.type})</div>
                              <div className="flex items-center gap-2">
                                <span className="text-red-400">{field.originalValue.toFixed(3)}</span>
                                <span className="text-white/40">→</span>
                                <span className="text-green-400">{field.modifiedValue.toFixed(3)}</span>
                                <Badge variant="outline" className="text-xs">Δ {field.delta.toFixed(3)}</Badge>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activePhase === 'extract' && results && (
                  <div className="space-y-3">
                    {/* Validation Coverage */}
                    <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Save className="w-5 h-5 text-indigo-400" />
                          <p className="text-white font-medium">
                            {results.provenance?.fieldCount || 0} fields extracted
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold text-cyan-400">
                            {((results.validatedCoverage || 0) * 100).toFixed(0)}%
                          </p>
                          <p className="text-white/60 text-xs">validated</p>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Progress value={(results.validatedCoverage || 0) * 100} className="h-2" />
                        <div className="flex items-center gap-3 text-xs">
                          <div className="flex items-center gap-1">
                            <FieldStatusBadge phase="validated" size="sm" />
                            <span className="text-white/80">{results.provenance?.validatedFields || 0}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <FieldStatusBadge phase="hypothesis" size="sm" />
                            <span className="text-white/80">{results.provenance?.hypothesisFields || 0}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <FieldStatusBadge phase="detected" size="sm" />
                            <span className="text-white/80">{results.provenance?.detectedFields || 0}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Field List */}
                    {results.fields && Object.keys(results.fields).length > 0 && (
                      <div className="space-y-2">
                        <p className="text-white/60 text-xs font-medium">Extracted Fields:</p>
                        {Object.entries(results.fields).map(([name, field], i) => (
                          <div key={i} className="bg-white/10 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1">
                              <div className="flex items-center gap-2">
                                <span className="text-cyan-400 font-mono text-sm">{name}</span>
                                <FieldStatusBadge phase={field.phase} size="sm" />
                              </div>
                              <span className="text-white font-bold">
                                {typeof field.value === 'number' ? field.value.toFixed(2) : field.value}
                                {field.unit && <span className="text-white/60 text-xs ml-1">{field.unit}</span>}
                              </span>
                            </div>
                            <div className="text-xs text-white/40">
                              Offset: {field.offset} • Type: {field.type}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Export Button */}
                    <Button
                      onClick={() => {
                        const exportData = {
                          ...results,
                          schemaMetadata: {
                            generatedBy: 'Binary Phaser',
                            generatedAt: new Date().toISOString(),
                            files: [file1?.name]
                          }
                        };
                        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `setup_${results.game}_${Date.now()}.json`;
                        a.click();
                        toast.success('AI-ready artifact exported');
                      }}
                      className="w-full bg-indigo-600 hover:bg-indigo-700"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Export AI-Ready Artifact
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="details" className="space-y-4">
                <div className="bg-white/10/30 rounded-lg p-4 max-h-96 overflow-auto">
                  <pre className="text-xs text-white/80">
                    {JSON.stringify(results, null, 2)}
                  </pre>
                </div>
              </TabsContent>

              <TabsContent value="raw" className="space-y-4">
                {results.header?.first256bytes && (
                  <div className="bg-white/5 rounded-lg p-4 font-mono text-xs overflow-auto">
                    {results.header.first256bytes.map((line, i) => (
                      <div key={i} className="text-white/80">
                        <span className="text-white/40">{(i * 16).toString(16).padStart(4, '0')}</span>
                        {' '}{line}
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
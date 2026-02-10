import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { apiClient } from '@/api/apiClient';
import { 
  TrendingUp, 
  Layers, 
  Zap,
  Info,
  Download,
  Maximize2
} from 'lucide-react';
import { toast } from 'sonner';

export default function BinarySimilarityHeatmap() {
  const [file1, setFile1] = useState(null);
  const [file2, setFile2] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [hoveredChunk, setHoveredChunk] = useState(null);
  const [viewMode, setViewMode] = useState('heatmap'); // heatmap, regions, metrics

  const analyzeFiles = async () => {
    if (!file1 || !file2) {
      toast.error('Please select two files');
      return;
    }

    setIsAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('file1', file1);
      formData.append('file2', file2);

      const response = await apiClient.functions.invoke('compare-binary-similarity', formData);

      if (response.data.success) {
        setResults(response.data);
        toast.success('Similarity analysis complete');
      } else {
        toast.error('Analysis failed');
      }
    } catch (error) {
      toast.error('Error: ' + error.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getChunkColor = (type, similarity) => {
    if (type === 'identical') return 'bg-green-500';
    if (type === 'similar') return 'bg-cyan-500';
    if (type === 'partial') return 'bg-amber-500';
    if (type === 'different') return 'bg-red-500';
    return 'bg-white/30';
  };

  const openInNewWindow = () => {
    const newWindow = window.open('', 'SimilarityHeatmap', 'width=1200,height=900');
    if (newWindow) {
      newWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Binary Similarity Heatmap - DDRE</title>
            <link rel="stylesheet" href="/globals.css">
            <style>
              body { margin: 0; padding: 20px; background: #09090b; }
              * { box-sizing: border-box; }
            </style>
          </head>
          <body>
            <div id="root"></div>
            <script>
              window.heatmapData = ${JSON.stringify(results)};
            </script>
          </body>
        </html>
      `);
      newWindow.document.close();
      toast.success('Opened in new window');
    }
  };

  return (
    <div className="space-y-4">
      {/* File Selection */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-500" />
            Binary Similarity Heatmap
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 ml-auto">
              Forensic Analysis
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-white/80 text-sm">File 1</label>
              <Input
                type="file"
                onChange={(e) => setFile1(e.target.files[0])}
                className="bg-white/10 border-white/15 text-white"
              />
              {file1 && (
                <p className="text-white/60 text-xs">{file1.name} ({file1.size} bytes)</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-white/80 text-sm">File 2</label>
              <Input
                type="file"
                onChange={(e) => setFile2(e.target.files[0])}
                className="bg-white/10 border-white/15 text-white"
              />
              {file2 && (
                <p className="text-white/60 text-xs">{file2.name} ({file2.size} bytes)</p>
              )}
            </div>
          </div>

          <Button
            onClick={analyzeFiles}
            disabled={!file1 || !file2 || isAnalyzing}
            className="w-full bg-cyan-600 hover:bg-cyan-700"
          >
            <Zap className="w-4 h-4 mr-2" />
            {isAnalyzing ? 'Analyzing...' : 'Compare Files'}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {results && (
        <>
          {/* Metrics Overview */}
          <Card className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border-cyan-500/30">
            <CardContent className="py-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-cyan-400" />
                  <span className="text-white font-medium">Similarity Score</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={openInNewWindow}
                    className="h-8 w-8 text-cyan-400"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white/10 rounded-lg p-3 text-center">
                  <p className="text-3xl font-bold text-cyan-400">
                    {(results.metrics.overallSimilarity * 100).toFixed(0)}%
                  </p>
                  <p className="text-white/60 text-xs mt-1">Overall</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-green-400">
                    {(results.metrics.byteSimilarity * 100).toFixed(0)}%
                  </p>
                  <p className="text-white/60 text-xs mt-1">Byte Match</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-blue-400">
                    {(results.metrics.structuralSimilarity * 100).toFixed(0)}%
                  </p>
                  <p className="text-white/60 text-xs mt-1">Structural</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-purple-400">
                    {results.metrics.identicalRegions}/{results.metrics.totalRegions}
                  </p>
                  <p className="text-white/60 text-xs mt-1">Identical Regions</p>
                </div>
              </div>

              {results.metrics.shiftedPatterns > 0 && (
                <div className="mt-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-400" />
                    <span className="text-amber-400 text-sm">
                      {results.metrics.shiftedPatterns} shifted pattern(s) detected
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* View Tabs */}
          <Card className="bg-white/5/50 border-white/10">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={viewMode === 'heatmap' ? 'default' : 'outline'}
                  onClick={() => setViewMode('heatmap')}
                  className={viewMode === 'heatmap' ? 'bg-cyan-600' : ''}
                >
                  Heatmap
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === 'regions' ? 'default' : 'outline'}
                  onClick={() => setViewMode('regions')}
                  className={viewMode === 'regions' ? 'bg-cyan-600' : ''}
                >
                  Regions
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === 'metrics' ? 'default' : 'outline'}
                  onClick={() => setViewMode('metrics')}
                  className={viewMode === 'metrics' ? 'bg-cyan-600' : ''}
                >
                  Metrics
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {/* Heatmap View */}
              {viewMode === 'heatmap' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-green-500 rounded" />
                        <span className="text-white/60">Identical</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-cyan-500 rounded" />
                        <span className="text-white/60">Similar</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-amber-500 rounded" />
                        <span className="text-white/60">Partial</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-red-500 rounded" />
                        <span className="text-white/60">Different</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-3 h-3 bg-white/30 rounded" />
                        <span className="text-white/60">New</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-32 gap-0.5 max-h-96 overflow-auto p-2 bg-black rounded-lg">
                    {results.heatmap.map((chunk, i) => (
                      <div
                        key={i}
                        className={`${getChunkColor(chunk.type, chunk.similarity)} w-3 h-3 cursor-pointer hover:ring-2 hover:ring-cyan-400 transition-all rounded-sm`}
                        style={{ opacity: 0.3 + (chunk.similarity * 0.7) }}
                        onMouseEnter={() => setHoveredChunk(chunk)}
                        onMouseLeave={() => setHoveredChunk(null)}
                        title={`Offset ${chunk.offset} - ${(chunk.similarity * 100).toFixed(0)}% match`}
                      />
                    ))}
                  </div>

                  {hoveredChunk && (
                    <div className="bg-white/10 rounded-lg p-3 border border-cyan-500/30">
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-white/60 text-xs">Offset</p>
                          <p className="text-white font-mono">0x{hoveredChunk.offset.toString(16).toUpperCase()}</p>
                        </div>
                        <div>
                          <p className="text-white/60 text-xs">Similarity</p>
                          <p className="text-cyan-400 font-bold">
                            {(hoveredChunk.similarity * 100).toFixed(1)}%
                          </p>
                        </div>
                        <div>
                          <p className="text-white/60 text-xs">Type</p>
                          <Badge className="text-xs">{hoveredChunk.type}</Badge>
                        </div>
                        <div>
                          <p className="text-white/60 text-xs">Size</p>
                          <p className="text-white">64 bytes</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Regions View */}
              {viewMode === 'regions' && (
                <div className="space-y-2 max-h-96 overflow-auto">
                  {results.regions.map((region, i) => (
                    <div key={i} className={`bg-white/10 rounded-lg p-3 border-l-4 ${
                      region.type === 'identical' ? 'border-green-500' :
                      region.type === 'similar' ? 'border-cyan-500' :
                      region.type === 'partial' ? 'border-amber-500' :
                      'border-red-500'
                    }`}>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className={`text-xs ${
                              region.type === 'identical' ? 'bg-green-500/20 text-green-400' :
                              region.type === 'similar' ? 'bg-cyan-500/20 text-cyan-400' :
                              region.type === 'partial' ? 'bg-amber-500/20 text-amber-400' :
                              'bg-red-500/20 text-red-400'
                            }`}>
                              {region.type}
                            </Badge>
                            <span className="text-white/60 text-xs">
                              {region.chunkCount} chunks
                            </span>
                            {region.shiftDetected && (
                              <Badge className="bg-blue-500/20 text-blue-400 text-xs">
                                Shifted +{region.shiftAmount}
                              </Badge>
                            )}
                          </div>
                          <p className="text-white text-sm font-mono">
                            0x{region.startOffset.toString(16)} - 0x{region.endOffset.toString(16)}
                          </p>
                        </div>
                        <span className="text-cyan-400 font-bold text-sm">
                          {(region.avgSimilarity * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Metrics View */}
              {viewMode === 'metrics' && (
                <div className="space-y-3">
                  <div className="bg-white/10 rounded-lg p-4">
                    <p className="text-white/80 text-sm mb-3">Detailed Metrics</p>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-white/40 text-xs">Identical Bytes</p>
                        <p className="text-white font-mono">
                          {results.metrics.identicalBytes.toLocaleString()} / {results.metrics.totalBytes.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-white/40 text-xs">Size Difference</p>
                        <p className="text-white font-mono">
                          {results.metrics.sizeDifference} bytes
                        </p>
                      </div>
                      <div>
                        <p className="text-white/40 text-xs">Region Similarity</p>
                        <p className="text-cyan-400 font-bold">
                          {(results.metrics.regionSimilarity * 100).toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-white/40 text-xs">Shifted Patterns</p>
                        <p className="text-amber-400 font-bold">
                          {results.metrics.shiftedPatterns}
                        </p>
                      </div>
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={() => {
                      const exportData = {
                        comparison: {
                          file1: results.file1Name,
                          file2: results.file2Name,
                          timestamp: new Date().toISOString()
                        },
                        ...results
                      };
                      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `similarity_analysis_${Date.now()}.json`;
                      a.click();
                      toast.success('Analysis exported');
                    }}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export Analysis
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
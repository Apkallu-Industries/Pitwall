import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/apiClient';
import { 
  Fingerprint, 
  Search, 
  Filter,
  TrendingUp,
  Copy,
  CheckCircle
} from 'lucide-react';
import { toast } from 'sonner';

export default function BinaryFingerprintView({ currentFingerprint = null }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGame, setSelectedGame] = useState('all');

  const { data: fingerprints = [], isLoading } = useQuery({
    queryKey: ['binaryFingerprints'],
    queryFn: () => apiClient.entities.BinaryFingerprint.list('-created_date', 100),
  });

  const filteredFingerprints = fingerprints.filter(fp => {
    const matchesSearch = fp.file_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          fp.file_hash.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGame = selectedGame === 'all' || fp.detected_game === selectedGame;
    return matchesSearch && matchesGame;
  });

  const getGameColor = (game) => {
    const colors = {
      acevo: 'rose',
      acc: 'purple',
      pmr: 'amber',
      lmu: 'cyan',
      iracing: 'emerald',
      rennsport: 'green'
    };
    return colors[game] || 'zinc';
  };

  const copyHash = (hash) => {
    navigator.clipboard.writeText(hash);
    toast.success('Hash copied');
  };

  if (isLoading) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-8">
          <div className="text-center text-white/60">Loading fingerprints...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Current Fingerprint */}
      {currentFingerprint && (
        <Card className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border-cyan-500/30 backdrop-blur">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-cyan-500" />
              Current File Fingerprint
              <Badge className={`bg-${getGameColor(currentFingerprint.detected_game)}-500/20 text-${getGameColor(currentFingerprint.detected_game)}-400 ml-auto`}>
                {currentFingerprint.detected_game}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white/10 rounded-lg p-3">
                <p className="text-white/60 text-xs mb-1">Confidence</p>
                <p className="text-2xl font-bold text-cyan-400">
                  {(currentFingerprint.confidence_score * 100).toFixed(0)}%
                </p>
              </div>
              <div className="bg-white/10 rounded-lg p-3">
                <p className="text-white/60 text-xs mb-1">File Size</p>
                <p className="text-white font-mono text-sm">
                  {(currentFingerprint.file_size / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="bg-white/10 rounded-lg p-3">
                <p className="text-white/60 text-xs mb-1">Status</p>
                <Badge className={
                  currentFingerprint.modification_status === 'stock' ? 'bg-green-500/20 text-green-400' :
                  currentFingerprint.modification_status === 'modified' ? 'bg-amber-500/20 text-amber-400' :
                  'bg-white/30/20 text-white/80'
                }>
                  {currentFingerprint.modification_status}
                </Badge>
              </div>
              <div className="bg-white/10 rounded-lg p-3">
                <p className="text-white/60 text-xs mb-1">Entropy</p>
                <p className="text-white font-mono text-sm">
                  {currentFingerprint.structure_signature?.entropy || 'N/A'}
                </p>
              </div>
            </div>

            <div className="bg-white/10 rounded-lg p-3">
              <div className="flex items-center justify-between mb-1">
                <p className="text-white/60 text-xs">File Hash</p>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={() => copyHash(currentFingerprint.file_hash)}
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
              <p className="text-cyan-400 font-mono text-xs break-all">
                {currentFingerprint.file_hash}
              </p>
            </div>

            {currentFingerprint.tags?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {currentFingerprint.tags.map((tag, i) => (
                  <Badge key={i} variant="outline" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            {currentFingerprint.similar?.length > 0 && (
              <div className="border-t border-white/15 pt-3">
                <p className="text-white/80 text-sm mb-2 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Similar Files Found: {currentFingerprint.similar.length}
                </p>
                <div className="space-y-2">
                  {currentFingerprint.similar.map((sim, i) => (
                    <div key={i} className="bg-white/5/50 rounded-lg p-2 flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm truncate">{sim.file_name}</p>
                        <p className="text-white/40 text-xs">{sim.detected_game}</p>
                      </div>
                      <Badge className="bg-cyan-500/20 text-cyan-400 text-xs ml-2">
                        {(sim.similarity * 100).toFixed(0)}% match
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Fingerprint Database */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Fingerprint className="w-5 h-5 text-purple-500" />
            Fingerprint Database
            <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 ml-auto">
              {filteredFingerprints.length} files
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search & Filter */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60" />
              <Input
                placeholder="Search by filename or hash..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-white/10 border-white/15 text-white"
              />
            </div>
            <select
              value={selectedGame}
              onChange={(e) => setSelectedGame(e.target.value)}
              className="bg-white/10 border border-white/15 text-white rounded-lg px-3 py-2 text-sm"
            >
              <option value="all">All Games</option>
              <option value="acevo">AC EVO</option>
              <option value="acc">ACC</option>
              <option value="pmr">PMR</option>
              <option value="lmu">LMU</option>
              <option value="iracing">iRacing</option>
              <option value="rennsport">Rennsport</option>
            </select>
          </div>

          {/* Fingerprint List */}
          <div className="space-y-2 max-h-[600px] overflow-auto">
            {filteredFingerprints.length === 0 ? (
              <div className="text-center py-8 text-white/40">
                No fingerprints found
              </div>
            ) : (
              filteredFingerprints.map((fp) => (
                <div key={fp.id} className="bg-white/10 rounded-lg p-3 hover:bg-white/10 transition-colors">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-medium text-sm truncate">{fp.file_name}</p>
                      <p className="text-white/40 text-xs font-mono truncate">
                        {fp.file_hash.slice(0, 16)}...
                      </p>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      <Badge className={`bg-${getGameColor(fp.detected_game)}-500/20 text-${getGameColor(fp.detected_game)}-400 text-xs`}>
                        {fp.detected_game}
                      </Badge>
                      {fp.confidence_score >= 0.8 && (
                        <CheckCircle className="w-4 h-4 text-green-400" />
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-white/60">
                    <span>{(fp.file_size / 1024).toFixed(1)} KB</span>
                    <span>•</span>
                    <span>{(fp.confidence_score * 100).toFixed(0)}% confidence</span>
                    <span>•</span>
                    <Badge variant="outline" className="text-xs">
                      {fp.modification_status}
                    </Badge>
                  </div>

                  {fp.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {fp.tags.map((tag, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
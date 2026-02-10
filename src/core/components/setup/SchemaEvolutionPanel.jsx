import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/api/apiClient';
import { 
  GitBranch, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle,
  XCircle,
  GitCommit,
  GitMerge,
  Clock,
  Zap
} from 'lucide-react';
import { toast } from 'sonner';

export default function SchemaEvolutionPanel({ fingerprintId, game }) {
  const [selectedProposal, setSelectedProposal] = useState(null);
  const queryClient = useQueryClient();

  const { data: driftData, isLoading, refetch } = useQuery({
    queryKey: ['schemaDrift', fingerprintId],
    queryFn: async () => {
      if (!fingerprintId) return null;
      const response = await apiClient.functions.invoke('detect-schema-drift', { 
        fingerprintId, 
        game 
      });
      return response.data;
    },
    enabled: !!fingerprintId
  });

  const approveProposalMutation = useMutation({
    mutationFn: async (proposal) => {
      const newVersion = await apiClient.entities.SchemaVersion.create({
        game: game,
        version: proposal.schema.version || '1.0.0',
        detected_game_version: driftData.analysis.changes[0]?.actual || 'unknown',
        schema_data: proposal.schema,
        field_count: proposal.schema.fields?.length || 0,
        confidence_score: proposal.confidence,
        fingerprint_id: fingerprintId,
        parent_version: driftData.currentSchema?.id,
        changelog: proposal.changelog || [],
        status: 'active',
        sample_files: []
      });

      // Deprecate old schema
      if (driftData.currentSchema) {
        await apiClient.entities.SchemaVersion.update(driftData.currentSchema.id, {
          status: 'deprecated'
        });
      }

      return newVersion;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schemaDrift'] });
      toast.success('Schema updated successfully');
      refetch();
    }
  });

  if (isLoading) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-8">
          <div className="text-center text-white/60">Analyzing schema drift...</div>
        </CardContent>
      </Card>
    );
  }

  if (!driftData || !fingerprintId) {
    return null;
  }

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-purple-500" />
          Schema Evolution Engine
          {driftData.hasDrift ? (
            <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 ml-auto">
              Drift Detected
            </Badge>
          ) : (
            <Badge className="bg-green-500/20 text-green-400 border-green-500/30 ml-auto">
              Schema Stable
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Drift Score */}
        <div className="bg-white/10 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-cyan-400" />
              <span className="text-white font-medium">Drift Score</span>
            </div>
            <div className="text-right">
              <p className={`text-3xl font-bold ${
                driftData.driftScore > 0.7 ? 'text-red-400' :
                driftData.driftScore > 0.3 ? 'text-amber-400' :
                'text-green-400'
              }`}>
                {(driftData.driftScore * 100).toFixed(0)}%
              </p>
              <p className="text-white/60 text-xs">structural change</p>
            </div>
          </div>

          {driftData.analysis?.changes?.length > 0 && (
            <div className="space-y-2 mt-4">
              <p className="text-white/80 text-sm font-medium">Detected Changes:</p>
              {driftData.analysis.changes.map((change, i) => (
                <div key={i} className="bg-white/5/50 rounded-lg p-3">
                  <div className="flex items-start justify-between mb-1">
                    <span className="text-cyan-400 text-sm font-medium">
                      {change.type.replace(/_/g, ' ').toUpperCase()}
                    </span>
                    {change.delta && (
                      <Badge variant="outline" className="text-xs">
                        Δ {change.delta}
                      </Badge>
                    )}
                  </div>
                  {change.expected !== undefined && (
                    <div className="text-xs text-white/60">
                      Expected: {change.expected} → Actual: {change.actual}
                    </div>
                  )}
                  {change.count && (
                    <div className="text-xs text-white/60">
                      {change.count} changes detected
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Current Schema */}
        {driftData.currentSchema && (
          <div className="bg-white/10 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <GitCommit className="w-4 h-4 text-green-400" />
              <span className="text-white font-medium">Active Schema</span>
              <Badge className="bg-green-500/20 text-green-400 text-xs ml-auto">
                v{driftData.currentSchema.version}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-white/40 text-xs">Fields</p>
                <p className="text-white">{driftData.currentSchema.field_count}</p>
              </div>
              <div>
                <p className="text-white/40 text-xs">Confidence</p>
                <p className="text-white">{(driftData.currentSchema.confidence_score * 100).toFixed(0)}%</p>
              </div>
              <div>
                <p className="text-white/40 text-xs">Status</p>
                <Badge variant="outline" className="text-xs">
                  {driftData.currentSchema.status}
                </Badge>
              </div>
            </div>
          </div>
        )}

        {/* Proposals */}
        {driftData.proposals?.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="text-white font-medium">Proposed Updates</span>
            </div>
            {driftData.proposals.map((proposal, i) => (
              <div 
                key={i} 
                className={`bg-white/10 rounded-lg p-4 border-2 transition-all cursor-pointer ${
                  selectedProposal === i 
                    ? 'border-cyan-500/50 bg-cyan-500/5' 
                    : 'border-transparent hover:border-white/15'
                }`}
                onClick={() => setSelectedProposal(i)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {proposal.type === 'incremental_update' && (
                        <GitMerge className="w-4 h-4 text-blue-400" />
                      )}
                      {proposal.type === 'major_version' && (
                        <AlertTriangle className="w-4 h-4 text-red-400" />
                      )}
                      {proposal.type === 'format_fork' && (
                        <GitBranch className="w-4 h-4 text-purple-400" />
                      )}
                      <span className="text-white font-medium text-sm">
                        {proposal.type.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </div>
                    <p className="text-white/80 text-xs mt-1">
                      {proposal.description}
                    </p>
                  </div>
                  <Badge className={`ml-2 text-xs ${
                    proposal.confidence >= 0.8 ? 'bg-green-500/20 text-green-400' :
                    proposal.confidence >= 0.6 ? 'bg-amber-500/20 text-amber-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>
                    {(proposal.confidence * 100).toFixed(0)}% confidence
                  </Badge>
                </div>

                {proposal.breaking && (
                  <Badge className="bg-red-500/20 text-red-400 text-xs mt-2">
                    Breaking Change
                  </Badge>
                )}

                {selectedProposal === i && (
                  <div className="mt-4 space-y-2 border-t border-white/15 pt-3">
                    {proposal.changelog?.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-white/60 text-xs font-medium">Changes:</p>
                        {proposal.changelog.slice(0, 3).map((change, j) => (
                          <p key={j} className="text-white/80 text-xs">
                            • {change.type}: {change.count || change.delta}
                          </p>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        onClick={() => approveProposalMutation.mutate(proposal)}
                        disabled={approveProposalMutation.isPending}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Approve & Apply
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedProposal(null)}
                      >
                        <XCircle className="w-3 h-3 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Schema History */}
        {driftData.relatedSchemas?.length > 0 && (
          <div className="bg-white/10 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-white/60" />
              <span className="text-white font-medium text-sm">Schema History</span>
            </div>
            <div className="space-y-2">
              {driftData.relatedSchemas.map((schema, i) => (
                <div key={schema.id} className="flex items-center gap-3 text-sm">
                  <div className={`w-2 h-2 rounded-full ${
                    schema.status === 'active' ? 'bg-green-400' :
                    schema.status === 'deprecated' ? 'bg-white/40' :
                    'bg-amber-400'
                  }`} />
                  <span className="text-white font-mono">v{schema.version}</span>
                  <span className="text-white/40 flex-1 truncate">
                    {schema.field_count} fields
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {schema.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
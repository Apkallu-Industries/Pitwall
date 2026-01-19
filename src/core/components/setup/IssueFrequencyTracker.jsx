import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/apiClient';
import { TrendingUp, AlertCircle } from 'lucide-react';

export default function IssueFrequencyTracker({ currentIssues = [] }) {
  const { data: reports = [] } = useQuery({
    queryKey: ['handlingIssueReports'],
    queryFn: () => apiClient.entities.HandlingIssueReport.list('-created_date', 100),
  });

  // Calculate issue frequency
  const issueFrequency = reports.reduce((acc, report) => {
    const key = report.issue_id;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  // Get top recurring issues
  const topIssues = Object.entries(issueFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .filter(([_, count]) => count >= 2);

  if (topIssues.length === 0) {
    return null;
  }

  return (
    <Card className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-amber-500/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-amber-400" />
          Recurring Issues
          <Badge className="bg-amber-500/20 text-amber-400 text-xs ml-auto">
            Pattern Detected
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-white/80 text-xs mb-3">
          These issues appear frequently in your sessions:
        </p>
        {topIssues.map(([issueId, count]) => {
          const isCurrentlySelected = currentIssues.includes(issueId);
          return (
            <div key={issueId} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                {isCurrentlySelected && (
                  <AlertCircle className="w-3 h-3 text-amber-400" />
                )}
                <span className={isCurrentlySelected ? 'text-amber-400' : 'text-white/80'}>
                  {issueId.replace(/_/g, ' ')}
                </span>
              </div>
              <Badge variant="outline" className="text-xs">
                {count}x sessions
              </Badge>
            </div>
          );
        })}
        <p className="text-amber-400/70 text-xs mt-3 italic">
          💡 Consider focusing your setup development on these persistent issues
        </p>
      </CardContent>
    </Card>
  );
}
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { CheckCircle, AlertTriangle, Search } from 'lucide-react';
import moment from 'moment';

export default function ValidationLog({ validations = [] }) {
  if (validations.length === 0) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-white/80">Validation History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-white/40 text-sm">
            No validations yet. Use Phase 4 to validate fields.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader>
        <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-400" />
          Validation History
          <Badge className="bg-green-500/20 text-green-400 text-xs">
            {validations.length} proven
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {validations.map((validation, i) => (
          <div key={i} className="bg-white/10 rounded-lg p-3 border-l-4 border-green-500">
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <p className="text-cyan-400 font-medium text-sm">{validation.fieldName}</p>
                <p className="text-white/60 text-xs mt-0.5">
                  Offset {validation.offset} • {validation.type}
                </p>
              </div>
              <Badge className="bg-green-500/20 text-green-400 text-xs">
                Validated
              </Badge>
            </div>
            
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2 text-white/80">
                <span className="text-white/40">Change:</span>
                <span className="text-red-400">{validation.originalValue}</span>
                <span className="text-white/40">→</span>
                <span className="text-green-400">{validation.modifiedValue}</span>
                <Badge variant="outline" className="text-xs">
                  Δ {validation.delta}
                </Badge>
              </div>
              
              <div className="flex items-center gap-2 text-white/60">
                <span className="text-white/40">Files:</span>
                <span className="truncate">{validation.originalFile}</span>
                <span className="text-white/40">→</span>
                <span className="truncate">{validation.modifiedFile}</span>
              </div>
              
              <div className="text-white/40">
                Validated: {moment(validation.timestamp).format('MMM D, YYYY • HH:mm')}
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
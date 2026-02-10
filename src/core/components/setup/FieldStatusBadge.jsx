import React from 'react';
import { Badge } from "@core/components/ui/badge";
import { Search, AlertTriangle, CheckCircle } from 'lucide-react';

export default function FieldStatusBadge({ phase, size = 'default' }) {
  const config = {
    detected: {
      icon: Search,
      label: 'Detected',
      className: 'bg-white/30/20 text-white/80 border-white/30/30'
    },
    hypothesis: {
      icon: AlertTriangle,
      label: 'Hypothesis',
      className: 'bg-amber-500/20 text-amber-400 border-amber-500/30'
    },
    validated: {
      icon: CheckCircle,
      label: 'Validated',
      className: 'bg-green-500/20 text-green-400 border-green-500/30'
    }
  };

  const { icon: Icon, label, className } = config[phase] || config.detected;
  const textSize = size === 'sm' ? 'text-xs' : 'text-sm';

  return (
    <Badge className={`${className} ${textSize} flex items-center gap-1`}>
      <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      {label}
    </Badge>
  );
}
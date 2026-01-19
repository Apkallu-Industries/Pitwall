import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";

/**
 * WidgetBase – A consistent container for all iRacing widgets.
 */
export default function WidgetBase({ title, children, className = "" }) {
  return (
    <Card className={`bg-zinc-950/50 border-zinc-800/50 backdrop-blur-sm ${className}`}>
      {title && (
        <CardHeader className="py-2 px-3 border-b border-zinc-800/50">
          <CardTitle className="text-xs uppercase font-bold tracking-wider text-zinc-500">
            {title}
          </CardTitle>
        </CardHeader>
      )}
      <CardContent className="p-3">
        {children}
      </CardContent>
    </Card>
  );
}

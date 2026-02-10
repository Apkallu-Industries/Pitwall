import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import LiveTelemetry from '@core/components/telemetry/LiveTelemetry';

/**
 * Remote Dashboard View
 * Optimized for tablets and secondary screens.
 */
export default function RemoteDashboard() {
  const { dashId } = useParams();
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchConfig() {
      try {
        const response = await fetch(`/api/dashboards/${dashId}`);
        const data = await response.json();
        if (data.dashboard) {
          setConfig(data.dashboard);
        }
      } catch (err) {
        console.error('Failed to fetch dashboard config:', err);
      } finally {
        setLoading(false);
      }
    }

    if (dashId) {
      fetchConfig();
    }
  }, [dashId]);

  if (loading) return <div className="p-8 text-center text-muted-foreground">Loading dashboard...</div>;
  if (!config) return <div className="p-8 text-center text-destructive">Dashboard configuration not found.</div>;

  return (
    <div className="min-h-screen bg-background p-4 flex flex-col gap-4">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold">{config.name}</h1>
        <div className="flex gap-2">
          {/* Status indicators could go here */}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 flex-1">
        {config.widgets?.map((widget, idx) => (
          <Card key={idx} className="overflow-hidden">
            <CardHeader className="py-2 px-3 bg-secondary/20">
              <CardTitle className="text-sm font-medium">{widget.type}</CardTitle>
            </CardHeader>
            <CardContent className="p-2 min-h-[150px] flex items-center justify-center">
              {/* This is a simplified rendering. In a real app, you'd have a Registry of widgets */}
              {widget.type === 'LiveTelemetry' && <LiveTelemetry />}
              {widget.type !== 'LiveTelemetry' && <div className="text-xs text-muted-foreground">Widget: {widget.type}</div>}
            </CardContent>
          </Card>
        ))}

        {!config.widgets?.length && (
          <div className="col-span-full py-20 text-center text-muted-foreground">
            No widgets configured for this dashboard.
          </div>
        )}
      </div>
    </div>
  );
}

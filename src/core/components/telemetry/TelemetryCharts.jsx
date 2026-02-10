import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Activity, Gauge as GaugeIcon, Thermometer } from 'lucide-react';

export default function TelemetryCharts({ telemetryData, statistics }) {
  const [activeChannel, setActiveChannel] = useState('speed');

  if (!telemetryData || telemetryData.length === 0) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-12 text-center text-white/60">
          No telemetry data available
        </CardContent>
      </Card>
    );
  }

  const channels = statistics?.availableChannels || [];
  const channelStats = statistics?.channels || {};

  const renderStatCard = (channel, icon) => {
    const stats = channelStats[channel];
    if (!stats || stats.count === 0) return null;

    return (
      <div className="p-4 bg-white/10/30 rounded-lg border border-white/15">
        <div className="flex items-center gap-2 mb-2">
          {icon}
          <span className="text-sm font-medium text-white capitalize">
            {channel.replace(/_/g, ' ')}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <div className="text-white/60">Min</div>
            <div className="text-white font-mono">{stats.min.toFixed(1)}</div>
          </div>
          <div>
            <div className="text-white/60">Avg</div>
            <div className="text-white font-mono">{stats.avg.toFixed(1)}</div>
          </div>
          <div>
            <div className="text-white/60">Max</div>
            <div className="text-white font-mono">{stats.max.toFixed(1)}</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {renderStatCard('speed', <Activity className="w-4 h-4 text-cyan-500" />)}
        {renderStatCard('rpm', <GaugeIcon className="w-4 h-4 text-rose-500" />)}
        {renderStatCard('throttle', <Activity className="w-4 h-4 text-green-500" />)}
        {renderStatCard('brake', <Activity className="w-4 h-4 text-red-500" />)}
      </div>

      {/* Charts */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-lg font-medium text-white">Telemetry Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeChannel} onValueChange={setActiveChannel}>
            <TabsList className="bg-white/10 mb-4">
              {channels.slice(0, 6).map(channel => (
                <TabsTrigger 
                  key={channel} 
                  value={channel}
                  className="data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-400 capitalize"
                >
                  {channel.replace(/_/g, ' ')}
                </TabsTrigger>
              ))}
            </TabsList>

            {channels.map(channel => (
              <TabsContent key={channel} value={channel}>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={telemetryData}>
                    <defs>
                      <linearGradient id={`color${channel}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis 
                      dataKey="time" 
                      stroke="#71717a"
                      tickFormatter={(value) => `${value.toFixed(1)}s`}
                    />
                    <YAxis stroke="#71717a" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#18181b', 
                        border: '1px solid #3f3f46',
                        borderRadius: '8px'
                      }}
                      labelStyle={{ color: '#a1a1aa' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey={channel} 
                      stroke="#f59e0b" 
                      fillOpacity={1}
                      fill={`url(#color${channel})`}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Multi-channel overlay */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-lg font-medium text-white">Multi-Channel View</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={telemetryData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis 
                dataKey="time" 
                stroke="#71717a"
                tickFormatter={(value) => `${value.toFixed(1)}s`}
              />
              <YAxis stroke="#71717a" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#18181b', 
                  border: '1px solid #3f3f46',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Line type="monotone" dataKey="speed" stroke="#06b6d4" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="rpm" stroke="#f43f5e" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="throttle" stroke="#22c55e" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="brake" stroke="#ef4444" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Gamepad2, Sparkles } from 'lucide-react';
import SteamLoginButton from '@core/components/auth/SteamLoginButton';

export default function SteamConnectPrompt() {
  return (
    <Card className="bg-gradient-to-br from-[#171a21] to-[#1b2838] border-[#66c0f4]/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Gamepad2 className="w-5 h-5 text-[#66c0f4]" />
          Connect Your Steam Account
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-start gap-2 text-sm text-white">
            <Sparkles className="w-4 h-4 text-[#66c0f4] mt-0.5 flex-shrink-0" />
            <span>Auto-detect your racing simulators and cars</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-white">
            <Sparkles className="w-4 h-4 text-[#66c0f4] mt-0.5 flex-shrink-0" />
            <span>Pre-fill setup forms based on your owned games</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-white">
            <Sparkles className="w-4 h-4 text-[#66c0f4] mt-0.5 flex-shrink-0" />
            <span>View your playtime and achievements</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-white">
            <Sparkles className="w-4 h-4 text-[#66c0f4] mt-0.5 flex-shrink-0" />
            <span>Get personalized setup recommendations</span>
          </div>
        </div>
        <SteamLoginButton returnUrl="/dashboard" />
      </CardContent>
    </Card>
  );
}
// widgets/lmu/LMUToolsControlPanelWidget.tsx
// Embeds the native LMU Tools control panel in an iframe
// Provides access to camera control, overlay toggles, and broadcast features

import React from 'react';

export function LMUToolsControlPanelWidget() {
  const CONTROL_PANEL_URL = 'http://localhost:6397/overlays/controlpanel.html';

  return (
    <div className="flex flex-col h-full bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 bg-gray-900 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <img 
            src="/assets/game-icons/lmu.png" 
            alt="LMU" 
            className="w-6 h-6"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
          <h3 className="text-sm font-semibold text-gray-300">LMU Tools Control Panel</h3>
        </div>
        
        <a
          href={CONTROL_PANEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"
        >
          Open in New Window
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Control Panel Iframe */}
      <div className="flex-1 relative">
        <iframe
          src={CONTROL_PANEL_URL}
          className="absolute inset-0 w-full h-full border-0"
          title="LMU Tools Control Panel"
          sandbox="allow-same-origin allow-scripts allow-forms"
        />
      </div>

      {/* Footer Help */}
      <div className="p-2 bg-gray-900 border-t border-gray-700">
        <p className="text-xs text-gray-500">
          📹 Broadcast-style controls for camera switching, overlays, and race direction
        </p>
      </div>
    </div>
  );
}

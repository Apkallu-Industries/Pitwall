// widgets/lmu/CalibrationPanelEnhanced.tsx
// Enhanced calibration panel with spline preview and mode switching

import React from 'react';

interface CalibrationPanelEnhancedProps {
  // Existing calibration controls
  rotation: number;
  scaleX: number;
  scaleY: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
  onChangeRotation: (value: number) => void;
  onChangeScaleX: (value: number) => void;
  onChangeScaleY: (value: number) => void;
  onChangeZoom: (value: number) => void;
  onChangeOffsetX: (value: number) => void;
  onChangeOffsetY: (value: number) => void;
  onReset: () => void;
  onCopyConfig: () => void;
  
  // NEW: Spline mode controls
  positionMode?: 'static' | 'spline';
  onTogglePositionMode?: () => void;
  splineAvailable?: boolean;
  showSplinePath?: boolean;
  onToggleSplinePath?: () => void;
  geometryInfo?: {
    centerlinePoints?: number;
    racingLinePoints?: number;
    corners?: number;
    lapsCollected?: number;
  };
}

export const CalibrationPanelEnhanced: React.FC<CalibrationPanelEnhancedProps> = ({
  rotation,
  scaleX,
  scaleY,
  zoom,
  offsetX,
  offsetY,
  onChangeRotation,
  onChangeScaleX,
  onChangeScaleY,
  onChangeZoom,
  onChangeOffsetX,
  onChangeOffsetY,
  onReset,
  onCopyConfig,
  positionMode = 'static',
  onTogglePositionMode,
  splineAvailable = false,
  showSplinePath = false,
  onToggleSplinePath,
  geometryInfo = {}
}) => {
  return (
    <div
      style={{
        position: 'fixed',
        top: '10px',
        right: '10px',
        background: 'rgba(0, 0, 0, 0.95)',
        border: '2px solid #00ff00',
        borderRadius: '8px',
        padding: '16px',
        color: '#00ff00',
        fontFamily: 'monospace',
        fontSize: '12px',
        zIndex: 9999,
        minWidth: '300px',
        maxWidth: '350px',
        maxHeight: '90vh',
        overflowY: 'auto'
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: '16px', fontWeight: 'bold', fontSize: '14px', textAlign: 'center' }}>
        🛠️ CONTRIBUTOR CALIBRATION PANEL
      </div>

      {/* NEW: Position Mode Selector */}
      <div style={{ 
        marginBottom: '16px', 
        padding: '12px', 
        background: 'rgba(0, 255, 0, 0.1)', 
        borderRadius: '4px',
        border: '1px solid #00ff00'
      }}>
        <div style={{ marginBottom: '8px', fontWeight: 'bold', fontSize: '11px' }}>
          🎯 POSITIONING MODE
        </div>
        
        <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
          <button
            onClick={onTogglePositionMode}
            disabled={!onTogglePositionMode}
            style={{
              flex: 1,
              padding: '8px',
              background: positionMode === 'static' ? '#ff9500' : '#00ff00',
              color: positionMode === 'static' ? 'white' : 'black',
              border: 'none',
              borderRadius: '4px',
              cursor: onTogglePositionMode ? 'pointer' : 'not-allowed',
              fontWeight: 'bold',
              fontSize: '11px'
            }}
          >
            {positionMode === 'static' ? '📍 Static (World→SVG)' : '🎯 Spline (Interpolated)'}
          </button>
        </div>

        {/* Spline Info */}
        {splineAvailable && (
          <div style={{ fontSize: '10px', color: '#88ff88' }}>
            <div>✅ Geometry Available</div>
            {geometryInfo.centerlinePoints && (
              <div>• Centerline: {geometryInfo.centerlinePoints} points</div>
            )}
            {geometryInfo.corners && (
              <div>• Corners: {geometryInfo.corners} detected</div>
            )}
            {geometryInfo.lapsCollected && (
              <div>• Laps: {geometryInfo.lapsCollected} collected</div>
            )}
          </div>
        )}

        {!splineAvailable && (
          <div style={{ fontSize: '10px', color: '#ffaa00' }}>
            ⚠️ Geometry not ready - Complete 3 clean laps
          </div>
        )}

        {/* Spline Path Toggle */}
        {splineAvailable && onToggleSplinePath && (
          <button
            onClick={onToggleSplinePath}
            style={{
              width: '100%',
              marginTop: '8px',
              padding: '6px',
              background: showSplinePath ? '#0088ff' : '#555',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '10px'
            }}
          >
            {showSplinePath ? '👁️ Hide Spline Path' : '👁️ Show Spline Path'}
          </button>
        )}
      </div>

      {/* SVG Calibration Section (Only for Static Mode) */}
      {positionMode === 'static' && (
        <div style={{ 
          marginBottom: '16px', 
          padding: '12px', 
          background: 'rgba(255, 149, 0, 0.1)', 
          borderRadius: '4px',
          border: '1px solid #ff9500'
        }}>
          <div style={{ marginBottom: '8px', fontWeight: 'bold', fontSize: '11px', color: '#ff9500' }}>
            📍 SVG ALIGNMENT (Static Mode Only)
          </div>

          {/* Rotation */}
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '4px' }}>
              Rotation: {rotation.toFixed(1)}°
            </label>
            <input
              type="range"
              min="0"
              max="360"
              step="0.1"
              value={rotation}
              onChange={(e) => onChangeRotation(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Rotation angle in degrees"
            />
          </div>

          {/* Scale X */}
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '4px' }}>
              Scale X: {scaleX.toFixed(4)}
            </label>
            <input
              type="range"
              min="0.9"
              max="1.1"
              step="0.0001"
              value={scaleX}
              onChange={(e) => onChangeScaleX(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Horizontal scale factor"
            />
          </div>

          {/* Scale Y */}
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '4px' }}>
              Scale Y: {scaleY.toFixed(4)}
            </label>
            <input
              type="range"
              min="0.9"
              max="1.1"
              step="0.0001"
              value={scaleY}
              onChange={(e) => onChangeScaleY(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Vertical scale factor"
            />
          </div>

          {/* Zoom */}
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '4px' }}>
              Zoom: {zoom.toFixed(3)}x
            </label>
            <input
              type="range"
              min="0.8"
              max="1.2"
              step="0.001"
              value={zoom}
              onChange={(e) => onChangeZoom(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Zoom level"
            />
          </div>

          {/* Offset X */}
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '4px' }}>
              Offset X: {offsetX.toFixed(1)}px
            </label>
            <input
              type="range"
              min="-100"
              max="100"
              step="0.1"
              value={offsetX}
              onChange={(e) => onChangeOffsetX(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Horizontal pixel offset"
            />
          </div>

          {/* Offset Y */}
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '4px' }}>
              Offset Y: {offsetY.toFixed(1)}px
            </label>
            <input
              type="range"
              min="-100"
              max="100"
              step="0.1"
              value={offsetY}
              onChange={(e) => onChangeOffsetY(Number(e.target.value))}
              style={{ width: '100%' }}
              aria-label="Vertical pixel offset"
            />
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
        <button
          onClick={onReset}
          style={{
            flex: 1,
            padding: '8px',
            background: '#ff4444',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          Reset
        </button>
        <button
          onClick={onCopyConfig}
          style={{
            flex: 1,
            padding: '8px',
            background: '#00ff00',
            color: 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          Copy Config
        </button>
      </div>

      {/* Current Config Display */}
      <div
        style={{
          marginTop: '12px',
          padding: '8px',
          background: 'rgba(0, 255, 0, 0.1)',
          borderRadius: '4px',
          fontSize: '10px',
          wordBreak: 'break-all',
        }}
      >
        <div style={{ marginBottom: '4px', fontWeight: 'bold' }}>
          Current Configuration:
        </div>
        <div>mode: {positionMode}</div>
        {positionMode === 'static' && (
          <>
            <div>rotation: {rotation.toFixed(1)}</div>
            <div>scaleX: {scaleX.toFixed(4)}</div>
            <div>scaleY: {scaleY.toFixed(4)}</div>
            <div>zoom: {zoom.toFixed(3)}</div>
            <div>offsetX: {offsetX.toFixed(1)}</div>
            <div>offsetY: {offsetY.toFixed(1)}</div>
          </>
        )}
      </div>

      {/* Usage Instructions */}
      <div
        style={{
          marginTop: '12px',
          padding: '8px',
          background: 'rgba(0, 150, 255, 0.1)',
          borderRadius: '4px',
          fontSize: '9px',
          color: '#88ddff',
          lineHeight: '1.4'
        }}
      >
        <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>📋 USAGE:</div>
        <div>• <strong>Spline Mode:</strong> Cars follow generated racing line - no calibration needed!</div>
        <div>• <strong>Static Mode:</strong> Manual SVG alignment - use sliders to match world coords</div>
        <div>• Toggle modes to compare accuracy</div>
        <div>• Copy config when satisfied with alignment</div>
      </div>
    </div>
  );
};

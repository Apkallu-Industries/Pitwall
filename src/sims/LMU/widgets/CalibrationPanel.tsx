// widgets/lmu/CalibrationPanel.tsx
import React from 'react';

interface CalibrationPanelProps {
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
}

export const CalibrationPanel: React.FC<CalibrationPanelProps> = ({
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
}) => {
  return (
    <div
      style={{
        position: 'fixed',
        top: '10px',
        right: '10px',
        background: 'rgba(0, 0, 0, 0.9)',
        border: '2px solid #00ff00',
        borderRadius: '8px',
        padding: '16px',
        color: '#00ff00',
        fontFamily: 'monospace',
        fontSize: '12px',
        zIndex: 9999,
        minWidth: '280px',
        maxWidth: '320px',
      }}
    >
      <div style={{ marginBottom: '12px', fontWeight: 'bold', fontSize: '14px', textAlign: 'center' }}>
        🛠️ DEV CALIBRATION PANEL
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
        <div>rotation: {rotation.toFixed(1)}</div>
        <div>scaleX: {scaleX.toFixed(4)}</div>
        <div>scaleY: {scaleY.toFixed(4)}</div>
        <div>zoom: {zoom.toFixed(3)}</div>
        <div>offsetX: {offsetX.toFixed(1)}</div>
        <div>offsetY: {offsetY.toFixed(1)}</div>
      </div>
    </div>
  );
};

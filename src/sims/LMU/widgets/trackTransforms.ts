// widgets/lmu/trackTransforms.ts
// Calibrated coordinate transforms for each circuit
// Values obtained through dev-mode calibration panel

export interface TrackTransform {
  rotation: number;  // Degrees (0-360)
  scaleX: number;    // Horizontal stretch/shrink
  scaleY: number;    // Vertical stretch/shrink
  zoom: number;      // Overall zoom level
  offsetX: number;   // Pixel offset horizontal
  offsetY: number;   // Pixel offset vertical
}

export const trackTransforms: Record<string, TrackTransform> = {
  spa: {
    rotation: 119,
    scaleX: 1.0,
    scaleY: 1.0,
    zoom: 1.0,
    offsetX: 0,
    offsetY: 0,
  },
  // Add more circuits here as you calibrate them:
  // nurburgring: { rotation: 15, scaleX: 1.0, scaleY: 1.0, zoom: 1.0, offsetX: 0, offsetY: 0 },
  // lemans: { rotation: 42, scaleX: 1.03, scaleY: 0.97, zoom: 1.0, offsetX: 0, offsetY: 0 },
};

export const getTrackTransform = (trackName: string): TrackTransform => {
  return trackTransforms[trackName.toLowerCase()] || {
    rotation: 0,
    scaleX: 1.0,
    scaleY: 1.0,
    zoom: 1.0,
    offsetX: 0,
    offsetY: 0,
  };
};

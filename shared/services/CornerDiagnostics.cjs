/**
 * Diagnostics event emitter for corner analytics
 * Emits diagnostics:corners when data quality issues are detected
 */

const backendEmitter = require('./backendEmitter.cjs');

/**
 * Check corner data quality and emit diagnostics if issues detected
 * @param {Array} corners - Computed corner metrics
 * @param {String} trackName - Track identifier
 * @param {Number} cleanFrameCount - Number of clean frames in lap
 */
function emitCornerDiagnostics(corners, trackName, cleanFrameCount) {
  const issues = [];
  const MIN_CLEAN_FRAMES = 100; // Threshold for "sparse data" warning

  // Check for sparse data
  if (cleanFrameCount < MIN_CLEAN_FRAMES) {
    issues.push({
      type: 'sparse_data',
      severity: 'warning',
      message: `Low frame count: ${cleanFrameCount} frames (expected >${MIN_CLEAN_FRAMES})`,
      cleanFrameCount,
    });
  }

  // Check for corners with insufficient data
  const insufficientCorners = corners.filter(c => !c.timeMs || c.timeMs < 10);
  if (insufficientCorners.length > 0) {
    issues.push({
      type: 'insufficient_corner_data',
      severity: 'warning',
      message: `${insufficientCorners.length} corner(s) with insufficient data`,
      corners: insufficientCorners.map(c => c.id),
    });
  }

  // Check for overlapping windows (future: detect if same frame matched multiple corners)
  // Placeholder for now

  // Emit diagnostics if issues found
  if (issues.length > 0) {
    backendEmitter.emit('diagnostics:corners', {
      trackName,
      timestamp: Date.now(),
      issues,
    });
  }
}

module.exports = {
  emitCornerDiagnostics,
};

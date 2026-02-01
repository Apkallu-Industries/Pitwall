module.exports = {
  source: 'napi', // Enforced Sovereign N-API
  tickRateHz: Number(process.env.IRACING_TICK_RATE_HZ || 60),
  timeoutMs: Number(process.env.IRACING_TIMEOUT_MS || 60)
};

export function roundToDecimals(num: number, decimals: number = 4): number {
  return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

export function calculatePercentageChange(oldValue: number, newValue: number): number {
  if (oldValue === 0) return 0;
  return ((newValue - oldValue) / oldValue) * 100;
}

export function calculateReturn(startValue: number, endValue: number): number {
  return calculatePercentageChange(startValue, endValue);
}

export function isValidNumber(value: unknown): value is number {
  return typeof value === 'number' && !isNaN(value) && isFinite(value);
}

export function safeDivide(numerator: number, denominator: number, fallback: number = 0): number {
  if (denominator === 0 || !isValidNumber(denominator)) {
    return fallback;
  }
  return numerator / denominator;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, val) => sum + val, 0) / values.length;
}

export function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  
  const avg = mean(values);
  const squaredDiffs = values.map(value => Math.pow(value - avg, 2));
  const avgSquaredDiff = mean(squaredDiffs);
  
  return Math.sqrt(avgSquaredDiff);
}

export function variance(values: number[]): number {
  if (values.length < 2) return 0;
  
  const avg = mean(values);
  const squaredDiffs = values.map(value => Math.pow(value - avg, 2));
  
  return mean(squaredDiffs);
}
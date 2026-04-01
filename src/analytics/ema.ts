export function calculateEMA(values: number[], period: number): number[] {
  if (values.length < period) {
    return [];
  }

  const emaValues: number[] = [];
  const multiplier = 2 / (period + 1);
  
  // Start with SMA for the first value
  let ema = values.slice(0, period).reduce((sum, val) => sum + val, 0) / period;
  emaValues.push(ema);
  
  // Calculate EMA for remaining values
  for (let i = period; i < values.length; i++) {
    ema = (values[i] * multiplier) + (ema * (1 - multiplier));
    emaValues.push(ema);
  }
  
  return emaValues;
}

export function getLatestEMA(values: number[], period: number): number | null {
  const emaValues = calculateEMA(values, period);
  return emaValues.length > 0 ? emaValues[emaValues.length - 1] : null;
}

export function getEMASignal(currentPrice: number, emaValue: number): {
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
} {
  const percentDiff = ((currentPrice - emaValue) / emaValue) * 100;
  
  if (Math.abs(percentDiff) < 0.5) {
    return { signal: 'neutral', strength: 'weak' };
  }
  
  const signal = percentDiff > 0 ? 'bullish' : 'bearish';
  const strength = Math.abs(percentDiff) > 3 ? 'strong' : 
                   Math.abs(percentDiff) > 1 ? 'moderate' : 'weak';
  
  return { signal, strength };
}
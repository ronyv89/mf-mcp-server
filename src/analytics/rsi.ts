export function calculateRSI(values: number[], period: number = 14): number[] {
  if (values.length < period + 1) {
    return [];
  }

  const rsiValues: number[] = [];
  const gains: number[] = [];
  const losses: number[] = [];

  // Calculate price changes
  for (let i = 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? Math.abs(change) : 0);
  }

  // Calculate initial average gain and loss
  let avgGain = gains.slice(0, period).reduce((sum, val) => sum + val, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((sum, val) => sum + val, 0) / period;

  // Calculate RSI
  for (let i = period; i < gains.length; i++) {
    if (i === period) {
      // First RSI calculation
      const rs = avgGain / (avgLoss || 0.001); // Avoid division by zero
      rsiValues.push(100 - (100 / (1 + rs)));
    } else {
      // Smoothed averages
      avgGain = ((avgGain * (period - 1)) + gains[i]) / period;
      avgLoss = ((avgLoss * (period - 1)) + losses[i]) / period;
      
      const rs = avgGain / (avgLoss || 0.001);
      rsiValues.push(100 - (100 / (1 + rs)));
    }
  }

  return rsiValues;
}

export function getLatestRSI(values: number[], period: number = 14): number | null {
  const rsiValues = calculateRSI(values, period);
  return rsiValues.length > 0 ? rsiValues[rsiValues.length - 1] : null;
}

export function getRSISignal(rsiValue: number): {
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
  level: 'overbought' | 'oversold' | 'normal';
} {
  let signal: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  let strength: 'strong' | 'moderate' | 'weak' = 'weak';
  let level: 'overbought' | 'oversold' | 'normal' = 'normal';

  if (rsiValue >= 70) {
    signal = 'bearish';
    level = 'overbought';
    strength = rsiValue >= 80 ? 'strong' : 'moderate';
  } else if (rsiValue <= 30) {
    signal = 'bullish';
    level = 'oversold';
    strength = rsiValue <= 20 ? 'strong' : 'moderate';
  } else if (rsiValue > 50) {
    signal = 'bullish';
    strength = 'weak';
  } else if (rsiValue < 50) {
    signal = 'bearish';
    strength = 'weak';
  }

  return { signal, strength, level };
}
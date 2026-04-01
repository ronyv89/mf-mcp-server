export function calculateROC(values: number[], period: number = 10): number[] {
  if (values.length < period + 1) {
    return [];
  }

  const rocValues: number[] = [];

  for (let i = period; i < values.length; i++) {
    const currentValue = values[i];
    const pastValue = values[i - period];
    
    if (pastValue === 0) {
      rocValues.push(0);
    } else {
      const roc = ((currentValue - pastValue) / pastValue) * 100;
      rocValues.push(roc);
    }
  }

  return rocValues;
}

export function getLatestROC(values: number[], period: number = 10): number | null {
  const rocValues = calculateROC(values, period);
  return rocValues.length > 0 ? rocValues[rocValues.length - 1] : null;
}

export function getROCSignal(rocValue: number): {
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
  momentum: 'accelerating' | 'decelerating' | 'stable';
} {
  let signal: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  let strength: 'strong' | 'moderate' | 'weak' = 'weak';
  let momentum: 'accelerating' | 'decelerating' | 'stable' = 'stable';

  const absRoc = Math.abs(rocValue);

  if (absRoc < 1) {
    signal = 'neutral';
    momentum = 'stable';
  } else {
    signal = rocValue > 0 ? 'bullish' : 'bearish';
    
    if (absRoc > 10) {
      strength = 'strong';
      momentum = 'accelerating';
    } else if (absRoc > 5) {
      strength = 'moderate';
      momentum = 'accelerating';
    } else {
      strength = 'weak';
      momentum = absRoc > 2 ? 'accelerating' : 'decelerating';
    }
  }

  return { signal, strength, momentum };
}
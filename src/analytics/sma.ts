import { mean } from '../utils/numbers.js';

export function calculateSMA(values: number[], period: number): number[] {
  if (values.length < period) {
    return [];
  }

  const smaValues: number[] = [];
  
  for (let i = period - 1; i < values.length; i++) {
    const windowValues = values.slice(i - period + 1, i + 1);
    smaValues.push(mean(windowValues));
  }
  
  return smaValues;
}

export function getLatestSMA(values: number[], period: number): number | null {
  const smaValues = calculateSMA(values, period);
  return smaValues.length > 0 ? smaValues[smaValues.length - 1] : null;
}

export function getSMASignal(currentPrice: number, smaValue: number): {
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
} {
  const percentDiff = ((currentPrice - smaValue) / smaValue) * 100;
  
  if (Math.abs(percentDiff) < 1) {
    return { signal: 'neutral', strength: 'weak' };
  }
  
  const signal = percentDiff > 0 ? 'bullish' : 'bearish';
  const strength = Math.abs(percentDiff) > 5 ? 'strong' : 
                   Math.abs(percentDiff) > 2 ? 'moderate' : 'weak';
  
  return { signal, strength };
}
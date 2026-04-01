import { calculateSMA } from './sma.js';
import { standardDeviation } from '../utils/numbers.js';

export interface BollingerBands {
  upperBand: number[];
  middleBand: number[];
  lowerBand: number[];
}

export function calculateBollingerBands(
  values: number[], 
  period: number = 20, 
  stdDevMultiplier: number = 2
): BollingerBands {
  if (values.length < period) {
    return { upperBand: [], middleBand: [], lowerBand: [] };
  }

  const middleBand = calculateSMA(values, period);
  const upperBand: number[] = [];
  const lowerBand: number[] = [];

  for (let i = period - 1; i < values.length; i++) {
    const windowValues = values.slice(i - period + 1, i + 1);
    const sma = middleBand[i - period + 1];
    const stdDev = standardDeviation(windowValues);
    
    upperBand.push(sma + (stdDev * stdDevMultiplier));
    lowerBand.push(sma - (stdDev * stdDevMultiplier));
  }

  return { upperBand, middleBand, lowerBand };
}

export function getLatestBollingerBands(
  values: number[], 
  period: number = 20, 
  stdDevMultiplier: number = 2
): { upper: number; middle: number; lower: number } | null {
  const bands = calculateBollingerBands(values, period, stdDevMultiplier);
  
  if (bands.upperBand.length === 0) {
    return null;
  }
  
  return {
    upper: bands.upperBand[bands.upperBand.length - 1],
    middle: bands.middleBand[bands.middleBand.length - 1],
    lower: bands.lowerBand[bands.lowerBand.length - 1]
  };
}

export function getBollingerSignal(
  currentPrice: number, 
  upper: number, 
  middle: number, 
  lower: number
): {
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
  position: 'above_upper' | 'below_lower' | 'in_range';
  percentB: number;
} {
  const percentB = (currentPrice - lower) / (upper - lower);
  
  let signal: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  let strength: 'strong' | 'moderate' | 'weak' = 'weak';
  let position: 'above_upper' | 'below_lower' | 'in_range' = 'in_range';
  
  if (currentPrice > upper) {
    position = 'above_upper';
    signal = 'bearish'; // Potential overbought
    strength = percentB > 1.2 ? 'strong' : 'moderate';
  } else if (currentPrice < lower) {
    position = 'below_lower';
    signal = 'bullish'; // Potential oversold
    strength = percentB < -0.2 ? 'strong' : 'moderate';
  } else {
    // Price is within bands
    if (currentPrice > middle) {
      signal = 'bullish';
      strength = percentB > 0.8 ? 'moderate' : 'weak';
    } else {
      signal = 'bearish';
      strength = percentB < 0.2 ? 'moderate' : 'weak';
    }
  }
  
  return { signal, strength, position, percentB };
}
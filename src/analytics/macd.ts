import { calculateEMA } from './ema.js';

export interface MACDResult {
  macdLine: number[];
  signalLine: number[];
  histogram: number[];
}

export function calculateMACD(
  values: number[], 
  fastPeriod: number = 12, 
  slowPeriod: number = 26, 
  signalPeriod: number = 9
): MACDResult {
  if (values.length < slowPeriod) {
    return { macdLine: [], signalLine: [], histogram: [] };
  }

  const fastEMA = calculateEMA(values, fastPeriod);
  const slowEMA = calculateEMA(values, slowPeriod);
  
  // MACD line = Fast EMA - Slow EMA
  const macdLine: number[] = [];
  const startIndex = slowPeriod - fastPeriod;
  
  for (let i = 0; i < slowEMA.length; i++) {
    macdLine.push(fastEMA[i + startIndex] - slowEMA[i]);
  }
  
  // Signal line = EMA of MACD line
  const signalLine = calculateEMA(macdLine, signalPeriod);
  
  // Histogram = MACD line - Signal line
  const histogram: number[] = [];
  const signalStartIndex = macdLine.length - signalLine.length;
  
  for (let i = 0; i < signalLine.length; i++) {
    histogram.push(macdLine[i + signalStartIndex] - signalLine[i]);
  }
  
  return { macdLine, signalLine, histogram };
}

export function getLatestMACD(
  values: number[], 
  fastPeriod: number = 12, 
  slowPeriod: number = 26, 
  signalPeriod: number = 9
): { macd: number; signal: number; histogram: number } | null {
  const result = calculateMACD(values, fastPeriod, slowPeriod, signalPeriod);
  
  if (result.macdLine.length === 0 || result.signalLine.length === 0) {
    return null;
  }
  
  return {
    macd: result.macdLine[result.macdLine.length - 1],
    signal: result.signalLine[result.signalLine.length - 1],
    histogram: result.histogram[result.histogram.length - 1]
  };
}

export function getMACDSignal(macd: number, signal: number, histogram: number): {
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
  crossover: 'bullish_crossover' | 'bearish_crossover' | 'none';
} {
  const isAboveSignal = macd > signal;
  const histogramIncreasing = histogram > 0;
  
  let signalType: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  let strength: 'strong' | 'moderate' | 'weak' = 'weak';
  let crossover: 'bullish_crossover' | 'bearish_crossover' | 'none' = 'none';
  
  if (isAboveSignal && histogramIncreasing) {
    signalType = 'bullish';
    strength = Math.abs(histogram) > 0.5 ? 'strong' : 'moderate';
  } else if (!isAboveSignal && !histogramIncreasing) {
    signalType = 'bearish';
    strength = Math.abs(histogram) > 0.5 ? 'strong' : 'moderate';
  }
  
  // Detect potential crossovers (simplified)
  if (Math.abs(macd - signal) < 0.1) {
    if (histogram > 0) {
      crossover = 'bullish_crossover';
    } else {
      crossover = 'bearish_crossover';
    }
  }
  
  return { signal: signalType, strength, crossover };
}
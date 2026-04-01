import { standardDeviation, mean } from '../utils/numbers.js';

export function calculateRollingStdDev(values: number[], period: number = 20): number[] {
  if (values.length < period) {
    return [];
  }

  const stdDevValues: number[] = [];

  for (let i = period - 1; i < values.length; i++) {
    const windowValues = values.slice(i - period + 1, i + 1);
    stdDevValues.push(standardDeviation(windowValues));
  }

  return stdDevValues;
}

export function getLatestStdDev(values: number[], period: number = 20): number | null {
  const stdDevValues = calculateRollingStdDev(values, period);
  return stdDevValues.length > 0 ? stdDevValues[stdDevValues.length - 1] : null;
}

export function getVolatilitySignal(stdDevValue: number, meanPrice: number): {
  signal: 'high_volatility' | 'low_volatility' | 'normal_volatility';
  strength: 'strong' | 'moderate' | 'weak';
  coefficientOfVariation: number;
} {
  const coefficientOfVariation = (stdDevValue / meanPrice) * 100;
  
  let signal: 'high_volatility' | 'low_volatility' | 'normal_volatility' = 'normal_volatility';
  let strength: 'strong' | 'moderate' | 'weak' = 'weak';

  if (coefficientOfVariation > 15) {
    signal = 'high_volatility';
    strength = coefficientOfVariation > 25 ? 'strong' : 'moderate';
  } else if (coefficientOfVariation < 5) {
    signal = 'low_volatility';
    strength = coefficientOfVariation < 2 ? 'strong' : 'moderate';
  } else {
    signal = 'normal_volatility';
    strength = 'weak';
  }

  return { signal, strength, coefficientOfVariation };
}
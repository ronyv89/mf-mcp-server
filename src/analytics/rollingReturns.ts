import { calculateReturn } from '../utils/numbers.js';

export interface RollingReturn {
  period: number;
  returns: number[];
  annualizedReturns: number[];
}

export function calculateRollingReturns(values: number[], periods: number[] = [30, 90, 180, 365]): RollingReturn[] {
  const results: RollingReturn[] = [];

  for (const period of periods) {
    if (values.length < period + 1) {
      results.push({
        period,
        returns: [],
        annualizedReturns: []
      });
      continue;
    }

    const returns: number[] = [];
    const annualizedReturns: number[] = [];

    for (let i = period; i < values.length; i++) {
      const startValue = values[i - period];
      const endValue = values[i];
      const totalReturn = calculateReturn(startValue, endValue);
      
      returns.push(totalReturn);
      
      // Annualized return = (1 + total return) ^ (365/period) - 1
      const annualizedReturn = (Math.pow(1 + totalReturn / 100, 365 / period) - 1) * 100;
      annualizedReturns.push(annualizedReturn);
    }

    results.push({
      period,
      returns,
      annualizedReturns
    });
  }

  return results;
}

export function getLatestRollingReturns(values: number[], periods: number[] = [30, 90, 180, 365]): {
  period: number;
  return: number;
  annualizedReturn: number;
}[] {
  const rollingReturns = calculateRollingReturns(values, periods);
  
  return rollingReturns.map(rr => ({
    period: rr.period,
    return: rr.returns.length > 0 ? rr.returns[rr.returns.length - 1] : 0,
    annualizedReturn: rr.annualizedReturns.length > 0 ? rr.annualizedReturns[rr.annualizedReturns.length - 1] : 0
  }));
}

export function getReturnSignal(annualizedReturn: number, period: number): {
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: 'strong' | 'moderate' | 'weak';
  category: 'excellent' | 'good' | 'average' | 'poor' | 'very_poor';
} {
  let signal: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  let strength: 'strong' | 'moderate' | 'weak' = 'weak';
  let category: 'excellent' | 'good' | 'average' | 'poor' | 'very_poor' = 'average';

  // Adjust thresholds based on period (shorter periods are more volatile)
  const multiplier = period < 90 ? 1.5 : period < 180 ? 1.2 : 1;
  
  if (annualizedReturn > 15 * multiplier) {
    signal = 'bullish';
    strength = 'strong';
    category = annualizedReturn > 25 * multiplier ? 'excellent' : 'good';
  } else if (annualizedReturn > 8 * multiplier) {
    signal = 'bullish';
    strength = 'moderate';
    category = 'good';
  } else if (annualizedReturn > 0) {
    signal = 'bullish';
    strength = 'weak';
    category = 'average';
  } else if (annualizedReturn > -10 * multiplier) {
    signal = 'bearish';
    strength = 'weak';
    category = 'poor';
  } else {
    signal = 'bearish';
    strength = annualizedReturn < -20 * multiplier ? 'strong' : 'moderate';
    category = 'very_poor';
  }

  return { signal, strength, category };
}
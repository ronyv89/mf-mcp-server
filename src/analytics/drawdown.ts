export interface DrawdownResult {
  drawdowns: number[];
  maxDrawdown: number;
  maxDrawdownPeriod: { start: number; end: number };
  currentDrawdown: number;
}

export function calculateDrawdown(values: number[]): DrawdownResult {
  if (values.length === 0) {
    return {
      drawdowns: [],
      maxDrawdown: 0,
      maxDrawdownPeriod: { start: 0, end: 0 },
      currentDrawdown: 0
    };
  }

  const drawdowns: number[] = [];
  let runningMax = values[0];
  let maxDrawdown = 0;
  let maxDrawdownStart = 0;
  let maxDrawdownEnd = 0;
  let currentDrawdownStart = 0;

  for (let i = 0; i < values.length; i++) {
    const currentValue = values[i];
    
    if (currentValue > runningMax) {
      runningMax = currentValue;
      currentDrawdownStart = i;
    }
    
    const drawdown = (runningMax - currentValue) / runningMax * 100;
    drawdowns.push(drawdown);
    
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
      maxDrawdownStart = currentDrawdownStart;
      maxDrawdownEnd = i;
    }
  }

  return {
    drawdowns,
    maxDrawdown,
    maxDrawdownPeriod: { start: maxDrawdownStart, end: maxDrawdownEnd },
    currentDrawdown: drawdowns[drawdowns.length - 1]
  };
}

export function getDrawdownSignal(currentDrawdown: number, maxDrawdown: number): {
  signal: 'recovery' | 'declining' | 'stable';
  severity: 'severe' | 'moderate' | 'mild';
  strength: 'strong' | 'moderate' | 'weak';
} {
  let signal: 'recovery' | 'declining' | 'stable' = 'stable';
  let severity: 'severe' | 'moderate' | 'mild' = 'mild';
  let strength: 'strong' | 'moderate' | 'weak' = 'weak';

  // Determine severity based on current drawdown
  if (currentDrawdown > 20) {
    severity = 'severe';
  } else if (currentDrawdown > 10) {
    severity = 'moderate';
  } else {
    severity = 'mild';
  }

  // Determine signal based on drawdown trend
  if (currentDrawdown === 0) {
    signal = 'recovery';
    strength = 'strong';
  } else if (currentDrawdown < maxDrawdown * 0.5) {
    signal = 'recovery';
    strength = currentDrawdown < maxDrawdown * 0.25 ? 'strong' : 'moderate';
  } else if (currentDrawdown >= maxDrawdown * 0.9) {
    signal = 'declining';
    strength = currentDrawdown === maxDrawdown ? 'strong' : 'moderate';
  } else {
    signal = 'stable';
    strength = 'weak';
  }

  return { signal, severity, strength };
}
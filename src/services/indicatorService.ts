import { mutualFundService } from './mutualFundService.js';
import { calculateSMA, getLatestSMA, getSMASignal } from '../analytics/sma.js';
import { calculateEMA, getLatestEMA, getEMASignal } from '../analytics/ema.js';
import { calculateRSI, getLatestRSI, getRSISignal } from '../analytics/rsi.js';
import { calculateMACD, getLatestMACD, getMACDSignal } from '../analytics/macd.js';
import { calculateBollingerBands, getLatestBollingerBands, getBollingerSignal } from '../analytics/bollinger.js';
import { calculateROC, getLatestROC, getROCSignal } from '../analytics/roc.js';
import { calculateRollingStdDev, getLatestStdDev, getVolatilitySignal } from '../analytics/stddev.js';
import { calculateDrawdown, getDrawdownSignal } from '../analytics/drawdown.js';
import { calculateRollingReturns, getLatestRollingReturns, getReturnSignal } from '../analytics/rollingReturns.js';
import { formatDate } from '../utils/dates.js';
import { roundToDecimals, mean, isValidNumber } from '../utils/numbers.js';
import { InsufficientDataError, ValidationError } from '../utils/errors.js';
import type { IndicatorConfig, IndicatorSnapshot } from '../types/indicator.js';

export class IndicatorService {
  async computeIndicators(
    schemeCode: string, 
    indicators?: string[], 
    config?: Partial<IndicatorConfig>
  ): Promise<IndicatorSnapshot> {
    if (!schemeCode.trim()) {
      throw new ValidationError('Scheme code cannot be empty');
    }

    // Get NAV history
    const navHistory = await mutualFundService.getNavHistory(schemeCode);
    
    if (navHistory.data.length < 50) { // Minimum data points for meaningful indicators
      throw new InsufficientDataError(
        `Insufficient data for indicators. Need at least 50 data points, got ${navHistory.data.length}`,
        { schemeCode, dataPoints: navHistory.data.length }
      );
    }

    const navValues = navHistory.data.map(record => record.nav);
    const latestDate = navHistory.data[navHistory.data.length - 1].date;

    // Default configuration
    const defaultConfig: IndicatorConfig = {
      sma: { periods: [20, 50, 200] },
      ema: { periods: [12, 26, 50] },
      rsi: { period: 14 },
      macd: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
      bollinger: { period: 20, stdDev: 2 },
      roc: { period: 10 },
      rolling: { periods: [30, 90, 180, 365] }
    };

    const mergedConfig = { ...defaultConfig, ...config };
    const requestedIndicators = indicators || ['sma', 'ema', 'rsi', 'macd', 'bollinger', 'roc', 'volatility', 'drawdown', 'returns'];

    const computedIndicators: Record<string, any> = {};
    const warnings: string[] = [];
    let overallSignal: 'bullish' | 'bearish' | 'neutral' = 'neutral';
    const signals: ('bullish' | 'bearish' | 'neutral')[] = [];

    // Compute SMA
    if (requestedIndicators.includes('sma') && mergedConfig.sma) {
      try {
        const smaData: Record<string, any> = {};
        for (const period of mergedConfig.sma.periods) {
          const latestSMA = getLatestSMA(navValues, period);
          if (latestSMA !== null) {
            const signal = getSMASignal(navValues[navValues.length - 1], latestSMA);
            smaData[`sma_${period}`] = {
              value: roundToDecimals(latestSMA),
              ...signal
            };
            signals.push(signal.signal);
          } else {
            warnings.push(`Insufficient data for SMA ${period}`);
          }
        }
        computedIndicators.sma = smaData;
      } catch (error) {
        warnings.push(`SMA calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute EMA
    if (requestedIndicators.includes('ema') && mergedConfig.ema) {
      try {
        const emaData: Record<string, any> = {};
        for (const period of mergedConfig.ema.periods) {
          const latestEMA = getLatestEMA(navValues, period);
          if (latestEMA !== null) {
            const signal = getEMASignal(navValues[navValues.length - 1], latestEMA);
            emaData[`ema_${period}`] = {
              value: roundToDecimals(latestEMA),
              ...signal
            };
            signals.push(signal.signal);
          } else {
            warnings.push(`Insufficient data for EMA ${period}`);
          }
        }
        computedIndicators.ema = emaData;
      } catch (error) {
        warnings.push(`EMA calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute RSI
    if (requestedIndicators.includes('rsi') && mergedConfig.rsi) {
      try {
        const latestRSI = getLatestRSI(navValues, mergedConfig.rsi.period);
        if (latestRSI !== null) {
          const signal = getRSISignal(latestRSI);
          computedIndicators.rsi = {
            value: roundToDecimals(latestRSI),
            period: mergedConfig.rsi.period,
            ...signal
          };
          signals.push(signal.signal);
        } else {
          warnings.push('Insufficient data for RSI');
        }
      } catch (error) {
        warnings.push(`RSI calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute MACD
    if (requestedIndicators.includes('macd') && mergedConfig.macd) {
      try {
        const latestMACD = getLatestMACD(navValues, mergedConfig.macd.fastPeriod, mergedConfig.macd.slowPeriod, mergedConfig.macd.signalPeriod);
        if (latestMACD !== null) {
          const signal = getMACDSignal(latestMACD.macd, latestMACD.signal, latestMACD.histogram);
          computedIndicators.macd = {
            macd: roundToDecimals(latestMACD.macd),
            signal_line: roundToDecimals(latestMACD.signal),
            histogram: roundToDecimals(latestMACD.histogram),
            ...signal
          };
          signals.push(signal.signal);
        } else {
          warnings.push('Insufficient data for MACD');
        }
      } catch (error) {
        warnings.push(`MACD calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute Bollinger Bands
    if (requestedIndicators.includes('bollinger') && mergedConfig.bollinger) {
      try {
        const latestBollinger = getLatestBollingerBands(navValues, mergedConfig.bollinger.period, mergedConfig.bollinger.stdDev);
        if (latestBollinger !== null) {
          const signal = getBollingerSignal(navValues[navValues.length - 1], latestBollinger.upper, latestBollinger.middle, latestBollinger.lower);
          computedIndicators.bollinger = {
            upper: roundToDecimals(latestBollinger.upper),
            middle: roundToDecimals(latestBollinger.middle),
            lower: roundToDecimals(latestBollinger.lower),
            current_price: roundToDecimals(navValues[navValues.length - 1]),
            ...signal
          };
          signals.push(signal.signal);
        } else {
          warnings.push('Insufficient data for Bollinger Bands');
        }
      } catch (error) {
        warnings.push(`Bollinger Bands calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute ROC
    if (requestedIndicators.includes('roc') && mergedConfig.roc) {
      try {
        const latestROC = getLatestROC(navValues, mergedConfig.roc.period);
        if (latestROC !== null) {
          const signal = getROCSignal(latestROC);
          computedIndicators.roc = {
            value: roundToDecimals(latestROC),
            period: mergedConfig.roc.period,
            ...signal
          };
          signals.push(signal.signal);
        } else {
          warnings.push('Insufficient data for ROC');
        }
      } catch (error) {
        warnings.push(`ROC calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute Volatility (Standard Deviation)
    if (requestedIndicators.includes('volatility')) {
      try {
        const latestStdDev = getLatestStdDev(navValues, 20);
        if (latestStdDev !== null) {
          const meanPrice = mean(navValues.slice(-20));
          const signal = getVolatilitySignal(latestStdDev, meanPrice);
          computedIndicators.volatility = {
            standard_deviation: roundToDecimals(latestStdDev),
            mean_price: roundToDecimals(meanPrice),
            ...signal
          };
        } else {
          warnings.push('Insufficient data for volatility calculation');
        }
      } catch (error) {
        warnings.push(`Volatility calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute Drawdown
    if (requestedIndicators.includes('drawdown')) {
      try {
        const drawdownResult = calculateDrawdown(navValues);
        const signal = getDrawdownSignal(drawdownResult.currentDrawdown, drawdownResult.maxDrawdown);
        computedIndicators.drawdown = {
          current_drawdown: roundToDecimals(drawdownResult.currentDrawdown),
          max_drawdown: roundToDecimals(drawdownResult.maxDrawdown),
          ...signal
        };
      } catch (error) {
        warnings.push(`Drawdown calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Compute Rolling Returns
    if (requestedIndicators.includes('returns') && mergedConfig.rolling) {
      try {
        const rollingReturns = getLatestRollingReturns(navValues, mergedConfig.rolling.periods);
        const returnsData: Record<string, any> = {};
        
        for (const returnData of rollingReturns) {
          if (isValidNumber(returnData.return)) {
            const signal = getReturnSignal(returnData.annualizedReturn, returnData.period);
            returnsData[`${returnData.period}d`] = {
              total_return: roundToDecimals(returnData.return),
              annualized_return: roundToDecimals(returnData.annualizedReturn),
              ...signal
            };
            if (returnData.period >= 90) { // Consider longer-term returns for overall signal
              signals.push(signal.signal);
            }
          }
        }
        computedIndicators.returns = returnsData;
      } catch (error) {
        warnings.push(`Rolling returns calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Calculate overall signal
    const bullishSignals = signals.filter(s => s === 'bullish').length;
    const bearishSignals = signals.filter(s => s === 'bearish').length;
    
    if (bullishSignals > bearishSignals * 1.5) {
      overallSignal = 'bullish';
    } else if (bearishSignals > bullishSignals * 1.5) {
      overallSignal = 'bearish';
    } else {
      overallSignal = 'neutral';
    }

    // Determine trend and momentum
    const trend = this.determineTrend(navValues.slice(-30)); // Last 30 data points
    const momentum = this.determineMomentum(navValues.slice(-10)); // Last 10 data points

    return {
      schemeCode,
      asOfDate: latestDate,
      indicators: computedIndicators,
      signals: {
        overall: overallSignal,
        trend,
        momentum
      },
      warnings: warnings.length > 0 ? warnings : undefined,
      dataQuality: {
        totalDataPoints: navHistory.data.length,
        missingDataPoints: 0, // We filter out invalid records
        earliestDate: navHistory.data[0].date,
        latestDate
      }
    };
  }

  private determineTrend(recentValues: number[]): 'uptrend' | 'downtrend' | 'sideways' {
    if (recentValues.length < 10) return 'sideways';
    
    const firstHalf = recentValues.slice(0, Math.floor(recentValues.length / 2));
    const secondHalf = recentValues.slice(Math.floor(recentValues.length / 2));
    
    const firstHalfAvg = mean(firstHalf);
    const secondHalfAvg = mean(secondHalf);
    
    const percentChange = ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100;
    
    if (percentChange > 2) return 'uptrend';
    if (percentChange < -2) return 'downtrend';
    return 'sideways';
  }

  private determineMomentum(recentValues: number[]): 'increasing' | 'decreasing' | 'stable' {
    if (recentValues.length < 5) return 'stable';
    
    const recent = recentValues.slice(-3);
    const previous = recentValues.slice(-6, -3);
    
    const recentAvg = mean(recent);
    const previousAvg = mean(previous);
    
    const percentChange = ((recentAvg - previousAvg) / previousAvg) * 100;
    
    if (percentChange > 1) return 'increasing';
    if (percentChange < -1) return 'decreasing';
    return 'stable';
  }
}

export const indicatorService = new IndicatorService();
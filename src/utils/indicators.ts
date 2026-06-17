/**
 * Technical Analysis Indicators Helper
 */

// Exponential Moving Average (EMA)
export function calculateEMA(data: number[], period: number): number[] {
  if (data.length < period) return new Array(data.length).fill(0);
  const ema: number[] = new Array(data.length).fill(0);
  
  // First value is Simple Moving Average (SMA)
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i];
  }
  const sma = sum / period;
  ema[period - 1] = sma;
  
  const multiplier = 2 / (period + 1);
  for (let i = period; i < data.length; i++) {
    ema[i] = (data[i] - ema[i - 1]) * multiplier + ema[i - 1];
  }
  
  // Fill initial elements with SMA or 0 for consistency
  for (let i = 0; i < period - 1; i++) {
    ema[i] = data[i]; // Fallback to raw data
  }
  
  return ema;
}

// Relative Strength Index (RSI)
export function calculateRSI(data: number[], period: number = 14): number[] {
  if (data.length <= period) return new Array(data.length).fill(50); // Default to neutral 50
  
  const rsi: number[] = new Array(data.length).fill(50);
  let gains = 0;
  let losses = 0;
  
  // First RSI calculation (SMA of gain/loss)
  for (let i = 1; i <= period; i++) {
    const diff = data[i] - data[i - 1];
    if (diff > 0) {
      gains += diff;
    } else {
      losses -= diff;
    }
  }
  
  let avgGain = gains / period;
  let avgLoss = losses / period;
  
  rsi[period] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  
  // Subsequent RSI calculations (Wilder's smoothing)
  for (let i = period + 1; i < data.length; i++) {
    const diff = data[i] - data[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    
    rsi[i] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  }
  
  return rsi;
}

// Bollinger Bands (BB)
export interface BollingerBandsResult {
  middle: number[];
  upper: number[];
  lower: number[];
}

export function calculateBollingerBands(
  data: number[],
  period: number = 20,
  stdDevMultiplier: number = 2
): BollingerBandsResult {
  const middle: number[] = new Array(data.length).fill(0);
  const upper: number[] = new Array(data.length).fill(0);
  const lower: number[] = new Array(data.length).fill(0);
  
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      middle[i] = data[i];
      upper[i] = data[i];
      lower[i] = data[i];
      continue;
    }
    
    // SMA for Middle Band
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += data[j];
    }
    const sma = sum / period;
    middle[i] = sma;
    
    // Standard Deviation
    let varianceSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      varianceSum += Math.pow(data[j] - sma, 2);
    }
    const stdDev = Math.sqrt(varianceSum / period);
    
    upper[i] = sma + stdDevMultiplier * stdDev;
    lower[i] = sma - stdDevMultiplier * stdDev;
  }
  
  return { middle, upper, lower };
}

// Moving Average Convergence Divergence (MACD)
export interface MACDResult {
  macdLine: number[];
  signalLine: number[];
  histogram: number[];
}

export function calculateMACD(data: number[]): MACDResult {
  const ema12 = calculateEMA(data, 12);
  const ema26 = calculateEMA(data, 26);
  
  const macdLine: number[] = new Array(data.length).fill(0);
  for (let i = 0; i < data.length; i++) {
    macdLine[i] = ema12[i] - ema26[i];
  }
  
  // Signal Line is EMA 9 of MACD Line
  const signalLine = calculateEMA(macdLine, 9);
  const histogram: number[] = new Array(data.length).fill(0);
  
  for (let i = 0; i < data.length; i++) {
    histogram[i] = macdLine[i] - signalLine[i];
  }
  
  return { macdLine, signalLine, histogram };
}

// Average True Range (ATR)
export function calculateATR(
  candles: { high: number; low: number; close: number }[],
  period: number = 14
): number[] {
  if (candles.length <= period) return new Array(candles.length).fill(0);
  
  const tr: number[] = new Array(candles.length).fill(0);
  
  // First TR value is high - low
  tr[0] = candles[0].high - candles[0].low;
  
  for (let i = 1; i < candles.length; i++) {
    const highLow = candles[i].high - candles[i].low;
    const highClosePrev = Math.abs(candles[i].high - candles[i - 1].close);
    const lowClosePrev = Math.abs(candles[i].low - candles[i - 1].close);
    tr[i] = Math.max(highLow, highClosePrev, lowClosePrev);
  }
  
  const atr: number[] = new Array(candles.length).fill(0);
  
  // Initial ATR value is SMA of TR
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += tr[i];
  }
  atr[period - 1] = sum / period;
  
  // Wilder's smoothing formula: ATR_i = (ATR_{i-1} * (period - 1) + TR_i) / period
  for (let i = period; i < candles.length; i++) {
    atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period;
  }
  
  // Fill initial items for consistency
  for (let i = 0; i < period - 1; i++) {
    atr[i] = tr[i];
  }
  
  return atr;
}

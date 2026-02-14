
export const calculateSMA = (data: number[], period: number): number[] => {
  const sma: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      sma.push(NaN);
      continue;
    }
    const slice = data.slice(i - period + 1, i + 1);
    const sum = slice.reduce((a, b) => a + b, 0);
    sma.push(sum / period);
  }
  return sma;
};

export const calculateEMA = (data: number[], period: number): number[] => {
  const ema: number[] = [];
  const k = 2 / (period + 1);
  let prevEma = data[0];
  ema.push(prevEma);
  for (let i = 1; i < data.length; i++) {
    const currentEma = data[i] * k + prevEma * (1 - k);
    ema.push(currentEma);
    prevEma = currentEma;
  }
  return ema;
};

export const calculateRSI = (data: number[], period: number = 14): number[] => {
  const rsi: number[] = [];
  let gains: number[] = [];
  let losses: number[] = [];

  for (let i = 1; i < data.length; i++) {
    const diff = data[i] - data[i - 1];
    gains.push(Math.max(0, diff));
    losses.push(Math.max(0, -diff));
  }

  for (let i = 0; i < data.length; i++) {
    if (i < period) {
      rsi.push(NaN);
      continue;
    }
    const avgGain = gains.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
    const avgLoss = losses.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
    if (avgLoss === 0) {
      rsi.push(100);
    } else {
      const rs = avgGain / avgLoss;
      rsi.push(100 - (100 / (1 + rs)));
    }
  }
  return rsi;
};

export const calculateMACD = (data: number[]) => {
  const ema12 = calculateEMA(data, 12);
  const ema26 = calculateEMA(data, 26);
  const macdLine = ema12.map((val, i) => val - ema26[i]);
  const signalLineInput = macdLine.filter(v => !isNaN(v));
  if (signalLineInput.length === 0) return { macdLine, signalLine: Array(data.length).fill(NaN), histogram: Array(data.length).fill(NaN) };
  
  const signalLine = calculateEMA(signalLineInput, 9);
  
  const paddedSignal = Array(macdLine.length - signalLine.length).fill(NaN).concat(signalLine);
  const histogram = macdLine.map((val, i) => val - paddedSignal[i]);
  
  return { macdLine, signalLine: paddedSignal, histogram };
};

export const calculateVolatility = (data: number[], window: number = 20): number[] => {
  const vol: number[] = [];
  const returns = data.slice(1).map((val, i) => (val - data[i]) / data[i]);
  
  for (let i = 0; i < data.length; i++) {
    if (i < window) {
      vol.push(NaN);
      continue;
    }
    const slice = returns.slice(i - window, i);
    const mean = slice.reduce((a, b) => a + b, 0) / window;
    const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / window;
    vol.push(Math.sqrt(variance) * Math.sqrt(252)); // Annualized
  }
  return vol;
};

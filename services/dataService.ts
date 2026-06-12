
import { PriceData } from '../types';
import { calculateSMA, calculateEMA, calculateRSI, calculateMACD, calculateVolatility } from '../utils/math';

export const MARKET_UNIVERSE = ['NVDA', 'AAPL', 'TSLA', 'AMD', 'BTC', 'ETH', 'GOOGL', 'MSFT', 'AMZN', 'META', 'MP'];

export const tickersConfig: Record<string, { start: number; drift: number; vol: number }> = {
  'MSFT': { start: 415.50, drift: 0.0005, vol: 0.012 },
  'AAPL': { start: 185.20, drift: 0.0003, vol: 0.010 },
  'NVDA': { start: 124.55, drift: 0.0012, vol: 0.025 },
  'BTC': { start: 67400.00, drift: 0.0008, vol: 0.045 },
  'ETH': { start: 3450.00, drift: 0.0007, vol: 0.050 },
  'AMZN': { start: 182.40, drift: 0.0006, vol: 0.015 },
  'META': { start: 475.60, drift: 0.0009, vol: 0.020 },
  'TSLA': { start: 178.50, drift: 0.0004, vol: 0.028 },
  'GOOGL': { start: 174.50, drift: 0.0003, vol: 0.014 },
  'GOOG': { start: 173.80, drift: 0.0003, vol: 0.014 },
  'MP': { start: 15.80, drift: 0.0004, vol: 0.022 },
  'CRWV': { start: 0.45, drift: 0.0002, vol: 0.015 },
  'IREN': { start: 8.50, drift: 0.0004, vol: 0.03 },
  'UUUU': { start: 5.80, drift: 0.0003, vol: 0.02 },
  'AMD': { start: 155.40, drift: 0.0008, vol: 0.025 }
};

export const generateMarketData = (
  ticker: string, 
  days: number = 180, 
  groundedPrice?: number,
  realHistory?: PriceData[]
): PriceData[] => {
  const config = tickersConfig[ticker] || { start: 100, drift: 0.0002, vol: 0.02 };
  
  let data: PriceData[] = [];

  if (realHistory && realHistory.length > 0) {
    data = [...realHistory];
  } else {
    let currentPrice = groundedPrice || config.start;
    const now = new Date();

    for (let i = 0; i <= days; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      
      const returns = config.drift + config.vol * (Math.random() - 0.5) * 2;
      const priceBefore = currentPrice / (1 + (i === 0 ? 0 : returns));
      
      const volatilityRange = currentPrice * config.vol;
      const high = Math.max(currentPrice, priceBefore) + Math.random() * volatilityRange * 0.4;
      const low = Math.min(currentPrice, priceBefore) - Math.random() * volatilityRange * 0.4;
      const open = i === 0 ? currentPrice * (1 - (returns || 0)) : priceBefore;
      const volume = Math.floor(1000000 + Math.random() * 5000000);

      data.unshift({
        date: date.toISOString().split('T')[0],
        open,
        high,
        low,
        close: currentPrice,
        volume,
      });
      
      currentPrice = priceBefore;
    }
  }

  const prices = data.map(d => d.close);
  const volumes = data.map(d => d.volume);
  
  const sma20 = calculateSMA(prices, 20);
  const sma50 = calculateSMA(prices, 50);
  const sma200 = calculateSMA(prices, 200);
  const ema20 = calculateEMA(prices, 20);
  const ema50 = calculateEMA(prices, 50);
  const rsi = calculateRSI(prices, 14);
  const macdResults = calculateMACD(prices);
  const volatility = calculateVolatility(prices, 20);
  const avgVolume20 = calculateSMA(volumes, 20);

  const cleanNaN = (val: number | undefined): number | undefined => {
    return (val === undefined || isNaN(val)) ? undefined : val;
  };

  return data.map((d, i) => {
    const avgVol = avgVolume20[i];
    const volSpike = i > 0 && d.volume > (avgVol * 1.8);
    
    return {
      ...d,
      sma20: cleanNaN(sma20[i]),
      sma50: cleanNaN(sma50[i]),
      sma200: cleanNaN(sma200[i]),
      ema20: cleanNaN(ema20[i]),
      ema50: cleanNaN(ema50[i]),
      rsi: cleanNaN(rsi[i]),
      macd: cleanNaN(macdResults.macdLine[i]),
      macdSignal: cleanNaN(macdResults.signalLine[i]),
      macdHist: cleanNaN(macdResults.histogram[i]),
      volatility: cleanNaN(volatility[i]),
      returns: i > 0 ? (prices[i] - prices[i-1]) / prices[i-1] : 0,
      priceChangePct: i > 0 ? ((prices[i] - prices[i-1]) / prices[i-1]) * 100 : 0,
      vwap: d.close + (Math.random() - 0.5),
      avgVolume20: cleanNaN(avgVol),
      volumeSpike: volSpike
    };
  });
};

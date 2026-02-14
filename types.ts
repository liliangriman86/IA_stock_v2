
export interface PriceData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  avgVolume20?: number;
  volumeSpike?: boolean;
  // Indicators
  sma20?: number;
  sma50?: number;
  sma200?: number;
  ema20?: number;
  ema50?: number;
  rsi?: number;
  macd?: number;
  macdSignal?: number;
  macdHist?: number;
  vwap?: number;
  volatility?: number;
  returns?: number;
  priceChangePct?: number;
}

export enum TradingSignal {
  BUY = 'BUY',
  SELL = 'SELL',
  HOLD = 'HOLD'
}

export interface PredictionResult {
  ticker: string;
  predictedReturn: number;
  pUp: number;
  pDown: number;
  confidence: number;
  intervalLow: number;
  intervalHigh: number;
  signal: TradingSignal;
  reasoning: string;
  featureImportance: { feature: string; importance: number }[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface MarketContext {
  currentPrice: number;
  lastUpdated: string;
  sources: GroundingSource[];
}

export type SentimentCategory = 'Earnings' | 'Fed' | 'Geopolitics' | 'Regulation';

export interface SentimentPoint {
  category: SentimentCategory;
  text: string;
  sentiment: 'positive' | 'negative' | 'neutral';
}

export interface SentimentAnalysis {
  overallScore: number; // -1 to 1
  macroScore: number;
  categoryScores: {
    earnings: number;
    fed: number;
    geopolitics: number;
    regulation: number;
  };
  top5Points: SentimentPoint[];
}

export interface BacktestResult {
  strategy: string;
  totalReturn: number;
  winRate: number;
  maxDrawdown: number;
  sharpeRatio: number;
  volatility: number;
  tradesCount: number;
  profitFactor: number;
  tradingOverhead: number; // The "MOH" logic for trading
  equityCurve: { date: string; equity: number }[];
}

export interface Message {
  role: 'user' | 'agent';
  content: string;
  timestamp: Date;
  data?: any;
}

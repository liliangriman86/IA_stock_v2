import { PriceData, PredictionResult, SentimentAnalysis } from "../types";

export async function fetchPositionRecommendation(
  ticker: string,
  entryPrice: number,
  shares: number
): Promise<any> {
  const response = await fetch('/api/position-recommendation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker, entryPrice, shares })
  });
  if (!response.ok) {
    throw new Error('API server position recommendation failed');
  }
  return response.json();
}

export async function fetchComprehensiveAnalysis(
  ticker: string, 
  technicalContext?: string,
  forceRefresh = false
): Promise<{
  price: number;
  sentiment: SentimentAnalysis;
  prediction: PredictionResult;
  sources: any[];
  priceSourceLabel?: string;
}> {
  const response = await fetch('/api/comprehensive-analysis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker, technicalContext, forceRefresh })
  });
  if (!response.ok) {
    throw new Error('API server comprehensive analysis failed');
  }
  return response.json();
}

export async function askAgent(prompt: string, marketData?: PriceData[]): Promise<string> {
  const response = await fetch('/api/ask-agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, marketData })
  });
  if (!response.ok) {
    throw new Error('API server agent query failed');
  }
  const data = await response.json();
  return data.text;
}

export async function fetchMarketData(ticker: string, days?: number): Promise<PriceData[]> {
  const response = await fetch('/api/market-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker, days })
  });
  if (!response.ok) {
    throw new Error('API server market data fetch failed');
  }
  return response.json();
}

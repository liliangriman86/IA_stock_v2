import { GoogleGenAI, Type } from "@google/genai";
import { PriceData, PredictionResult, TradingSignal, SentimentAnalysis, GroundingSource } from "../types";
import { tickersConfig } from "./dataService";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || process.env.API_KEY || "",
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const SYSTEM_INSTRUCTION = `
You are the Position Recommendation Engine for QuantAlpha.
You evaluate stock positions using a strict 6-layer decision pipeline:
1. REAL-TIME DATA (Live price, pressure, volume)
2. MOMENTUM (1D/1W/1M trends)
3. INDICATORS (RSI, MACD, EMA, Support/Resistance)
4. ML MODEL (Near-term probability 1-7 days)
5. SENTIMENT (Analyst tone, macro environment)
6. HISTORICAL vs ENTRY (P/L analysis against user entry)

Decision logic:
- BUY: Strong bullish multi-layer setup.
- ACCUMULATE: Long-term bullish, minor short-term risk.
- HOLD: Neutral bias.
- SELL: Multiple bearish layers or significant downside risk.
`;

const cache: Record<string, { data: any, timestamp: number }> = {};
const CACHE_TTL = 3 * 60 * 1000; // 3 minutes cache TTL to conserve Google Search Grounding quota

const cleanJson = (text: string) => {
  return text.replace(/```json/g, '').replace(/```/g, '').trim();
};

const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  retries = 2,
  delay = 1000,
  isSearch = false
): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    const errStr = String(error).toLowerCase();
    
    const isQuotaError = 
      errStr.includes("429") || 
      errStr.includes("quota") || 
      errStr.includes("exhausted") || 
      errStr.includes("rate-limit") ||
      errStr.includes("resource");

    if (isSearch && isQuotaError) {
      console.log(`[Search Quota Blocked] Quota limit for search grounding reached. Skipping retries to trigger fast search-free fallback.`);
      throw error;
    }

    const isTransient = 
      errStr.includes("503") || 
      errStr.includes("unavailable") || 
      errStr.includes("demand") ||
      isQuotaError ||
      errStr.includes("timeout");

    if (retries > 0 && isTransient) {
      console.log(`[Handled Transient] Gemini call failed: ${error.message || errStr}. Retrying in ${delay}ms... (${retries} left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return retryWithBackoff(fn, retries - 1, delay * 1.5, isSearch);
    }
    throw error;
  }
};

class RequestManager {
  private queue: (() => Promise<void>)[] = [];
  private isProcessing = false;
  private lastSearchTime = 0;
  private MIN_GAP_MS = 1500; // Spacing requests out nicely to prevent concurrency peaks

  async add<T>(task: () => Promise<T>, priority = false): Promise<T> {
    return new Promise((resolve, reject) => {
      const wrappedTask = async () => {
        try {
          const now = Date.now();
          const timeSinceLast = now - this.lastSearchTime;
          if (timeSinceLast < this.MIN_GAP_MS) {
            await new Promise(r => setTimeout(r, this.MIN_GAP_MS - timeSinceLast));
          }
          
          const result = await task();
          this.lastSearchTime = Date.now();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };

      if (priority) {
        this.queue.unshift(wrappedTask);
      } else {
        this.queue.push(wrappedTask);
      }
      this.process();
    });
  }

  private async process() {
    if (this.isProcessing || this.queue.length === 0) return;
    this.isProcessing = true;
    while (this.queue.length > 0) {
      const task = this.queue.shift();
      if (task) {
        try {
          await task();
        } catch (e) {
          // Continue processing queue even if individual task fails
        }
      }
    }
    this.isProcessing = false;
  }
}

const globalRequestManager = new RequestManager();

export async function fetchYahooFinancePrice(ticker: string): Promise<number | null> {
  try {
    let yahooTicker = ticker;
    if (ticker === 'BTC') yahooTicker = 'BTC-USD';
    if (ticker === 'ETH') yahooTicker = 'ETH-USD';
    
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${yahooTicker}?interval=1m&range=1d`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    const result = json?.chart?.result?.[0];
    const price = result?.meta?.regularMarketPrice;
    return typeof price === 'number' && price > 0 ? price : null;
  } catch (error) {
    console.error(`[Yahoo Feeds] Failed to fetch price for ${ticker}:`, error);
    return null;
  }
}

export async function fetchPositionRecommendation(
  ticker: string,
  entryPrice: number,
  shares: number
): Promise<any> {
  const model = 'gemini-3.5-flash';
  
  let baselinePrice = tickersConfig[ticker]?.start || entryPrice || 100;
  let isRealPrice = false;
  try {
    const yahooPrice = await fetchYahooFinancePrice(ticker);
    if (yahooPrice && yahooPrice > 0) {
      baselinePrice = yahooPrice;
      isRealPrice = true;
    }
  } catch (err) {
    console.log(`Failed to pre-fetch price for ${ticker}:`, err);
  }

  const performCall = async (useSearch: boolean): Promise<any> => {
    const contents = useSearch
      ? `Search for structural momentum details and analyst sentiment review and perform a deep-dive recommendation for ${ticker}. 
      The current live price is around $${baselinePrice}.
      Entry Price: $${entryPrice}. 
      Shares: ${shares}.
      Follow the 6-layer decision pipeline exactly. 
      IMPORTANT: You MUST suggest a specific numeric "targetPrice" (exit/profit taking) and "stopLoss" (risk floor) based on current technical levels.
      Return as a structured JSON object only.`
      : `Perform a deep-dive recommendation for ${ticker} using a baseline current price of $${baselinePrice}.
      Entry Price: $${entryPrice}. 
      Shares: ${shares}.
      Follow the 6-layer decision pipeline exactly. 
      IMPORTANT: You MUST suggest a specific numeric "targetPrice" (exit/profit taking) and "stopLoss" (risk floor) based on current technical levels.
      Do not search online. Return as a structured JSON object only with currentPrice: ${baselinePrice}.`;

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        tools: useSearch ? [{ googleSearch: {} }] : [],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            finalAction: { type: Type.STRING, enum: ['BUY', 'SELL', 'HOLD', 'ACCUMULATE'] },
            targetPrice: { type: Type.NUMBER, description: "The price level to take profits or re-evaluate for SELL." },
            stopLoss: { type: Type.NUMBER, description: "The price level to exit to preserve capital." },
            layers: {
              type: Type.OBJECT,
              properties: {
                realTime: { type: Type.STRING },
                momentum: { type: Type.STRING },
                indicators: { type: Type.STRING },
                mlModel: { type: Type.STRING },
                sentiment: { type: Type.STRING },
                historical: { type: Type.STRING }
              }
            },
            currentPrice: { type: Type.NUMBER },
            conclusion: { type: Type.STRING }
          },
          required: ["finalAction", "targetPrice", "stopLoss", "layers", "conclusion", "currentPrice"]
        }
      },
    });
    return response;
  };

  try {
    let response;
    try {
      response = await retryWithBackoff(() => globalRequestManager.add(() => performCall(true), true), 2, 1000, true);
    } catch (err: any) {
      const errStr = String(err).toLowerCase();
      if (errStr.includes("429") || errStr.includes("quota") || errStr.includes("exhausted") || errStr.includes("resource") || errStr.includes("503") || errStr.includes("unavailable") || errStr.includes("demand")) {
        console.log(`[Handled Quota/Unavailable] Falling back to search-free recommendation for ${ticker}`);
        response = await retryWithBackoff(() => globalRequestManager.add(() => performCall(false), true), 1, 500, false);
      } else {
        throw err;
      }
    }

    const data = JSON.parse(cleanJson(response.text));
    
    return {
      finalAction: data.finalAction || 'HOLD',
      targetPrice: typeof data.targetPrice === 'number' && !isNaN(data.targetPrice) ? data.targetPrice : baselinePrice * 1.2,
      stopLoss: typeof data.stopLoss === 'number' && !isNaN(data.stopLoss) ? data.stopLoss : baselinePrice * 0.9,
      layers: {
        realTime: data.layers?.realTime || 'Analyzing...',
        momentum: data.layers?.momentum || 'Analyzing...',
        indicators: data.layers?.indicators || 'Analyzing...',
        mlModel: data.layers?.mlModel || 'Analyzing...',
        sentiment: data.layers?.sentiment || 'Analyzing...',
        historical: data.layers?.historical || 'Analyzing...'
      },
      currentPrice: typeof data.currentPrice === 'number' && !isNaN(data.currentPrice) ? data.currentPrice : baselinePrice,
      conclusion: data.conclusion || 'Synthesis complete.'
    };
  } catch (error) {
    console.log(`[Handled Fallback] Recommendation engine inactive: ${error instanceof Error ? error.message : String(error)}`);
    const fallbackPrice = baselinePrice;
    return {
      finalAction: 'HOLD',
      targetPrice: fallbackPrice * 1.15,
      stopLoss: fallbackPrice * 0.9,
      layers: {
        realTime: 'Direct data stream offline.',
        momentum: 'Momentum models steady.',
        indicators: 'Overlay signals holding.',
        mlModel: 'ML confidence indices within model expectations.',
        sentiment: 'News and flow channels neutral.',
        historical: 'Position metrics offline.'
      },
      currentPrice: fallbackPrice,
      conclusion: 'Synthesis system offline. Falling back to default baseline.'
    };
  }
}

export async function fetchComprehensiveAnalysis(
  ticker: string, 
  technicalContext?: string,
  forceRefresh = false
): Promise<{
  price: number;
  sentiment: SentimentAnalysis;
  prediction: PredictionResult;
  sources: GroundingSource[];
  priceSourceLabel?: string;
}> {
  if (!forceRefresh && cache[ticker] && (Date.now() - cache[ticker].timestamp < CACHE_TTL)) {
    return cache[ticker].data;
  }

  const model = 'gemini-3.5-flash';
  
  let baselinePrice = tickersConfig[ticker]?.start || 100;
  let isRealPrice = false;
  try {
    const yahooPrice = await fetchYahooFinancePrice(ticker);
    if (yahooPrice && yahooPrice > 0) {
      baselinePrice = yahooPrice;
      isRealPrice = true;
    }
  } catch (err) {
    console.log(`Failed to pre-fetch price for ${ticker}:`, err);
  }
  
  const performCall = async (useSearch: boolean): Promise<any> => {
    const contents = useSearch
      ? `Search Google for structural details and analyst reviews regarding ${ticker}. The current real-time live trading price is around $${baselinePrice} USD. Write an institutional qualitative prediction for the next 5 days and perform sentiment analysis. Return the results strictly as JSON with price: ${baselinePrice}, priceSource: "Yahoo Finance (Real-Time)".`
      : `Based on a baseline price of $${baselinePrice} for ${ticker}, write an institutional qualitative prediction for the next 5 days and perform sentiment analysis (overallScore, macroScore, categoryScores, top5Points). Do not search online. Return the results strictly as JSON with price: ${baselinePrice}, and priceSource: "QuantAlpha Core Baseline".`;

    return await ai.models.generateContent({
      model,
      contents,
      config: {
        tools: useSearch ? [{ googleSearch: {} }] : [],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            price: { type: Type.NUMBER, description: "The fresh, real-time live trading price of the asset in USD." },
            priceSource: { type: Type.STRING },
            sentiment: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.NUMBER },
                macroScore: { type: Type.NUMBER },
                categoryScores: {
                  type: Type.OBJECT,
                  properties: {
                    earnings: { type: Type.NUMBER },
                    fed: { type: Type.NUMBER },
                    geopolitics: { type: Type.NUMBER },
                    regulation: { type: Type.NUMBER }
                  }
                },
                top5Points: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING },
                      text: { type: Type.STRING },
                      sentiment: { type: Type.STRING }
                    }
                  }
                }
              },
              required: ["overallScore", "categoryScores", "top5Points"]
            },
            prediction: {
              type: Type.OBJECT,
              properties: {
                predictedReturn: { type: Type.NUMBER },
                pUp: { type: Type.NUMBER },
                pDown: { type: Type.NUMBER },
                confidence: { type: Type.NUMBER },
                intervalLow: { type: Type.NUMBER },
                intervalHigh: { type: Type.NUMBER },
                signal: { type: Type.STRING, enum: ['BUY', 'SELL', 'HOLD'] },
                reasoning: { type: Type.STRING },
                featureImportance: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      feature: { type: Type.STRING },
                      importance: { type: Type.NUMBER }
                    }
                  }
                }
              },
              required: ["predictedReturn", "pUp", "pDown", "confidence", "signal", "reasoning", "featureImportance"]
            }
          },
          required: ["price", "sentiment", "prediction"]
        }
      },
    });
  };

  try {
    let response;
    try {
      response = await retryWithBackoff(() => globalRequestManager.add(() => performCall(true)), 2, 1000, true);
    } catch (err: any) {
      const errStr = String(err).toLowerCase();
      if (errStr.includes("429") || errStr.includes("quota") || errStr.includes("exhausted") || errStr.includes("resource") || errStr.includes("503") || errStr.includes("unavailable") || errStr.includes("demand")) {
        console.log(`[Handled Quota/Unavailable] Falling back to search-free generation for ${ticker}`);
        response = await retryWithBackoff(() => globalRequestManager.add(() => performCall(false)), 1, 500, false);
      } else {
        throw err;
      }
    }

    const data = JSON.parse(cleanJson(response.text));
    
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => ({
      title: chunk.web?.title || 'Financial Source',
      uri: chunk.web?.uri || '#'
    })) || [];

    const rawSentiment = data.sentiment || {};
    const rawPrediction = data.prediction || {};

    const sentiment: SentimentAnalysis = {
      overallScore: typeof rawSentiment.overallScore === 'number' && !isNaN(rawSentiment.overallScore) ? rawSentiment.overallScore : 0,
      macroScore: typeof rawSentiment.macroScore === 'number' && !isNaN(rawSentiment.macroScore) ? rawSentiment.macroScore : 0,
      categoryScores: {
        earnings: typeof rawSentiment.categoryScores?.earnings === 'number' && !isNaN(rawSentiment.categoryScores.earnings) ? rawSentiment.categoryScores.earnings : 0,
        fed: typeof rawSentiment.categoryScores?.fed === 'number' && !isNaN(rawSentiment.categoryScores.fed) ? rawSentiment.categoryScores.fed : 0,
        geopolitics: typeof rawSentiment.categoryScores?.geopolitics === 'number' && !isNaN(rawSentiment.categoryScores.geopolitics) ? rawSentiment.categoryScores.geopolitics : 0,
        regulation: typeof rawSentiment.categoryScores?.regulation === 'number' && !isNaN(rawSentiment.categoryScores.regulation) ? rawSentiment.categoryScores.regulation : 0,
      },
      top5Points: Array.isArray(rawSentiment.top5Points) ? rawSentiment.top5Points.map((pt: any) => ({
        category: pt.category || 'Geopolitics',
        text: pt.text || 'Market catalyst scanned',
        sentiment: pt.sentiment === 'positive' || pt.sentiment === 'negative' || pt.sentiment === 'neutral' ? pt.sentiment : 'neutral'
      })) : []
    };

    const prediction: PredictionResult = {
      ticker,
      predictedReturn: typeof rawPrediction.predictedReturn === 'number' && !isNaN(rawPrediction.predictedReturn) ? rawPrediction.predictedReturn : 0,
      pUp: typeof rawPrediction.pUp === 'number' && !isNaN(rawPrediction.pUp) ? rawPrediction.pUp : 0.5,
      pDown: typeof rawPrediction.pDown === 'number' && !isNaN(rawPrediction.pDown) ? rawPrediction.pDown : 0.5,
      confidence: typeof rawPrediction.confidence === 'number' && !isNaN(rawPrediction.confidence) ? rawPrediction.confidence : 0.5,
      intervalLow: typeof rawPrediction.intervalLow === 'number' && !isNaN(rawPrediction.intervalLow) ? rawPrediction.intervalLow : 0,
      intervalHigh: typeof rawPrediction.intervalHigh === 'number' && !isNaN(rawPrediction.intervalHigh) ? rawPrediction.intervalHigh : 0,
      signal: rawPrediction.signal === 'BUY' || rawPrediction.signal === 'SELL' || rawPrediction.signal === 'HOLD' ? rawPrediction.signal : TradingSignal.HOLD,
      reasoning: rawPrediction.reasoning || 'Synthesis complete.',
      featureImportance: Array.isArray(rawPrediction.featureImportance) ? rawPrediction.featureImportance.map((f: any) => ({
        feature: f.feature || 'Technical signature',
        importance: typeof f.importance === 'number' && !isNaN(f.importance) ? f.importance : 0.33
      })) : []
    };

    const finalResult = {
      price: baselinePrice,
      priceSourceLabel: isRealPrice ? 'Yahoo Finance (Real-Time)' : (data.priceSource || (sources.length > 0 ? sources[0].title : 'Grounded Quote')),
      sentiment,
      prediction,
      sources: sources.filter((s: any) => s.uri !== '#')
    };

    cache[ticker] = { data: finalResult, timestamp: Date.now() };
    return finalResult;

  } catch (error: any) {
    console.log(`[Handled Fallback] Comprehensive analysis inactive: ${error instanceof Error ? error.message : String(error)}`);
    const fallbackPrice = baselinePrice;
    return {
      price: fallbackPrice,
      priceSourceLabel: isRealPrice ? 'Yahoo Finance (Real-Time)' : 'Fallback',
      sentiment: { overallScore: 0, macroScore: 0, categoryScores: { earnings: 0, fed: 0, geopolitics: 0, regulation: 0 }, top5Points: [] },
      prediction: { ticker, predictedReturn: 0, pUp: 0.5, pDown: 0.5, confidence: 0.5, intervalLow: 0, intervalHigh: 0, signal: TradingSignal.HOLD, reasoning: "Sync error. Baseline active.", featureImportance: [] },
      sources: []
    };
  }
}

export async function askAgent(prompt: string, marketData?: PriceData[]): Promise<string> {
  const model = 'gemini-3.5-flash';
  const recentDataStr = marketData ? JSON.stringify(marketData.slice(-5)) : "No data.";
  const fullPrompt = `Context: ${recentDataStr}. User Question: ${prompt}`;
  try {
    const response = await retryWithBackoff(
      () => ai.models.generateContent({
        model,
        contents: fullPrompt,
        config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: 0.7 },
      }),
      2,
      1000
    );
    return response.text || "I'm sorry, I couldn't process that request.";
  } catch (error: any) {
    console.log(`[Handled Fallback] Ask-agent call inactive: ${error instanceof Error ? error.message : String(error)}`);
    return "The system is currently experiencing high demand. Please try again in a few moments.";
  }
}

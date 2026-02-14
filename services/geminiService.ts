
import { GoogleGenAI, Type } from "@google/genai";
import { PriceData, PredictionResult, TradingSignal, SentimentAnalysis, GroundingSource } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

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
const CACHE_TTL = 5 * 60 * 1000;

const cleanJson = (text: string) => {
  return text.replace(/```json/g, '').replace(/```/g, '').trim();
};

class RequestManager {
  private queue: (() => Promise<void>)[] = [];
  private isProcessing = false;
  private lastSearchTime = 0;
  private MIN_GAP_MS = 3100;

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
      if (task) await task();
    }
    this.isProcessing = false;
  }
}

const globalRequestManager = new RequestManager();

export async function fetchPositionRecommendation(
  ticker: string,
  entryPrice: number,
  shares: number
): Promise<any> {
  const model = 'gemini-3-pro-preview';
  
  const performCall = async (): Promise<any> => {
    const response = await ai.models.generateContent({
      model,
      contents: `Perform a deep-dive recommendation for ${ticker}. 
      Entry Price: $${entryPrice}. 
      Shares: ${shares}.
      Follow the 6-layer decision pipeline exactly. 
      IMPORTANT: You MUST suggest a specific numeric "targetPrice" (exit/profit taking) and "stopLoss" (risk floor) based on current technical levels.
      Return as a structured JSON object only.`,
      config: {
        tools: [{ googleSearch: {} }],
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
    const response = await globalRequestManager.add(() => performCall(), true);
    return JSON.parse(cleanJson(response.text));
  } catch (error) {
    console.error("Recommendation engine error:", error);
    throw error;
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

  const model = 'gemini-3-pro-preview';
  
  const performCall = async (useSearch: boolean): Promise<any> => {
    return await ai.models.generateContent({
      model,
      contents: `What is the current LIVE USD trading price for ${ticker}? Analyze sentiment and predict next 5 days. Return as JSON.`,
      config: {
        tools: useSearch ? [{ googleSearch: {} }] : [],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            price: { type: Type.NUMBER },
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
              required: ["predictedReturn", "signal", "reasoning", "featureImportance"]
            }
          },
          required: ["price", "sentiment", "prediction"]
        }
      },
    });
  };

  try {
    const response = await globalRequestManager.add(() => performCall(true));
    const data = JSON.parse(cleanJson(response.text));
    
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => ({
      title: chunk.web?.title || 'Financial Source',
      uri: chunk.web?.uri || '#'
    })) || [];

    const finalResult = {
      price: data.price || 0,
      priceSourceLabel: data.priceSource || (sources.length > 0 ? sources[0].title : 'Grounded Quote'),
      sentiment: data.sentiment,
      prediction: { ...data.prediction, ticker },
      sources: sources.filter((s: any) => s.uri !== '#')
    };

    cache[ticker] = { data: finalResult, timestamp: Date.now() };
    return finalResult;

  } catch (error: any) {
    return {
      price: 100,
      priceSourceLabel: 'Fallback',
      sentiment: { overallScore: 0, macroScore: 0, categoryScores: { earnings: 0, fed: 0, geopolitics: 0, regulation: 0 }, top5Points: [] },
      prediction: { ticker, predictedReturn: 0, pUp: 0.5, pDown: 0.5, confidence: 0, intervalLow: 0, intervalHigh: 0, signal: TradingSignal.HOLD, reasoning: "Sync error.", featureImportance: [] },
      sources: []
    };
  }
}

export async function askAgent(prompt: string, marketData?: PriceData[]): Promise<string> {
  const model = 'gemini-3-pro-preview';
  const recentDataStr = marketData ? JSON.stringify(marketData.slice(-5)) : "No data.";
  const fullPrompt = `Context: ${recentDataStr}. User Question: ${prompt}`;
  try {
    const response = await ai.models.generateContent({
      model,
      contents: fullPrompt,
      config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: 0.7 },
    });
    return response.text || "I'm sorry, I couldn't process that request.";
  } catch (error) {
    return "The system is currently unavailable. Please try again later.";
  }
}

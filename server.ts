import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { 
  fetchComprehensiveAnalysis, 
  fetchPositionRecommendation, 
  askAgent 
} from "./services/geminiService.server";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Crucial middlewires
  app.use(express.json());

  // Define API and service proxy endpoints BEFORE Vite middleware
  app.post("/api/comprehensive-analysis", async (req, res) => {
    try {
      const { ticker, technicalContext, forceRefresh } = req.body;
      const result = await fetchComprehensiveAnalysis(ticker, technicalContext, forceRefresh);
      res.json(result);
    } catch (error: any) {
      console.error("API error in comprehensive-analysis:", error);
      res.status(500).json({ error: error.message || "Failed to process comprehensive analysis" });
    }
  });

  app.post("/api/position-recommendation", async (req, res) => {
    try {
      const { ticker, entryPrice, shares } = req.body;
      const result = await fetchPositionRecommendation(ticker, entryPrice, shares);
      res.json(result);
    } catch (error: any) {
      console.error("API error in position-recommendation:", error);
      res.status(500).json({ error: error.message || "Failed to process position recommendation" });
    }
  });

  app.post("/api/ask-agent", async (req, res) => {
    try {
      const { prompt, marketData } = req.body;
      const result = await askAgent(prompt, marketData);
      res.json({ text: result });
    } catch (error: any) {
      console.error("API error in ask-agent:", error);
      res.status(500).json({ error: error.message || "Failed to process agent query" });
    }
  });

  app.post("/api/market-data", async (req, res) => {
    try {
      const { ticker, days } = req.body;
      const daysCount = days || 180;
      
      let yahooTicker = ticker || "NVDA";
      if (yahooTicker === "BTC") yahooTicker = "BTC-USD";
      if (yahooTicker === "ETH") yahooTicker = "ETH-USD";
      
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${yahooTicker}?interval=1d&range=6mo`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch Yahoo Finance data for ${ticker}`);
      }
      
      const json: any = await response.json();
      const result = json?.chart?.result?.[0];
      const timestamps = result?.timestamp;
      const quote = result?.indicators?.quote?.[0];
      const adjclose = result?.indicators?.adjclose?.[0]?.adjclose;
      
      if (!timestamps || !quote) {
        throw new Error(`Invalid stock data returned for ${ticker}`);
      }

      const history: any[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const dateStr = new Date(timestamps[i] * 1000).toISOString().split('T')[0];
        const close = adjclose?.[i] ?? quote.close?.[i];
        const open = quote.open?.[i] ?? close;
        const high = quote.high?.[i] ?? close;
        const low = quote.low?.[i] ?? close;
        const volume = quote.volume?.[i] ?? 0;

        if (close !== undefined && close !== null && !isNaN(close)) {
          history.push({
            date: dateStr,
            open,
            high,
            low,
            close,
            volume
          });
        }
      }

      const sliced = history.slice(-daysCount);
      res.json(sliced);
    } catch (error: any) {
      console.error("API error in market-data:", error);
      res.status(500).json({ error: error.message || "Failed to fetch market data" });
    }
  });

  // Vite Asset Serving and Routing Configuration
  if (process.env.NODE_ENV !== "production") {
    // Development Mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production Mode
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server successfully started on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});

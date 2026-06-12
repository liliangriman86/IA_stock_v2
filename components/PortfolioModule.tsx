
import React, { useEffect, useState, useRef } from 'react';
import { Briefcase, Database, RefreshCw, AlertCircle, Loader2, Target, BrainCircuit, Activity, LineChart, MessageSquare, Info, Cpu, ShieldAlert, Crosshair, ShieldCheck, Layers, TrendingUp } from 'lucide-react';
import { fetchComprehensiveAnalysis, fetchPositionRecommendation } from '../services/geminiService';
import { tickersConfig } from '../services/dataService';

interface PortfolioItem {
  ticker: string;
  entry_date: string;
  shares: number;
  entry_price: number;
  current_price?: number;
  recommendation?: any;
}

const PortfolioModule: React.FC = () => {
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [analyzingTicker, setAnalyzingTicker] = useState<string | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [expandedTicker, setExpandedTicker] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const progressInterval = useRef<number | null>(null);

  const loadPortfolio = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('portfolio.json');
      if (!response.ok) throw new Error('Could not load portfolio.json');
      const data: PortfolioItem[] = await response.json();
      
      const initializedData = data.map(item => ({
        ...item,
        current_price: tickersConfig[item.ticker]?.start || item.entry_price
      }));
      setPortfolio(initializedData);
      setIsLoading(false);
      setIsSyncing(true);
      
      for (const item of initializedData) {
        try {
          const analysis = await fetchComprehensiveAnalysis(item.ticker);
          setPortfolio(prev => prev.map(p => 
            p.ticker === item.ticker ? { ...p, current_price: analysis.price } : p
          ));
        } catch (e) {
          console.warn(`Could not ground price for ${item.ticker}`, e);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch portfolio data');
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  };

  const startProgressAnimation = () => {
    setAnalysisProgress(0);
    if (progressInterval.current) window.clearInterval(progressInterval.current);
    
    progressInterval.current = window.setInterval(() => {
      setAnalysisProgress(prev => {
        if (prev >= 95) return 95;
        const inc = prev < 50 ? 5 : prev < 80 ? 2 : 0.5;
        return prev + inc;
      });
    }, 200);
  };

  const getRecommendation = async (item: PortfolioItem) => {
    if (analyzingTicker) return;
    setAnalyzingTicker(item.ticker);
    startProgressAnimation();
    
    try {
      const rec = await fetchPositionRecommendation(item.ticker, item.entry_price, item.shares);
      
      setPortfolio(prev => prev.map(p => 
        p.ticker === item.ticker ? { ...p, recommendation: rec, current_price: rec.currentPrice } : p
      ));
      
      setAnalysisProgress(100);
      setTimeout(() => {
        setExpandedTicker(item.ticker);
        setAnalyzingTicker(null);
        if (progressInterval.current) window.clearInterval(progressInterval.current);
      }, 500);
      
    } catch (e) {
      console.error("Analysis failed", e);
      setAnalyzingTicker(null);
      if (progressInterval.current) window.clearInterval(progressInterval.current);
    }
  };

  useEffect(() => {
    loadPortfolio();
    return () => {
      if (progressInterval.current) window.clearInterval(progressInterval.current);
    };
  }, []);

  const getActionColor = (action: string) => {
    switch (action) {
      case 'BUY': return 'text-green-400 bg-green-500/10 border-green-500/20';
      case 'SELL': return 'text-red-400 bg-red-500/10 border-red-500/20';
      case 'ACCUMULATE': return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
      default: return 'text-gray-400 bg-gray-500/10 border-gray-500/20';
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-4">
        <RefreshCw className="text-blue-500 animate-spin" size={48} />
        <h3 className="text-xl font-black text-white uppercase tracking-tighter">Accessing Vault...</h3>
        <p className="text-gray-500 text-xs font-mono uppercase tracking-widest">Reading portfolio.json</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-2xl font-black tracking-tighter text-white uppercase flex items-center gap-3">
            <Briefcase className="text-blue-500" size={24} />
            Institutional Holdings
          </h2>
          <div className="flex items-center gap-2 mt-1">
             <p className="text-gray-500 text-xs font-medium uppercase tracking-widest">Grounded market reconciliation</p>
             {isSyncing && (
               <span className="flex items-center gap-1.5 text-[9px] text-blue-400 font-black uppercase animate-pulse">
                 <Loader2 size={10} className="animate-spin" /> Live Pricing Active
               </span>
             )}
          </div>
        </div>
        <button 
          onClick={loadPortfolio}
          disabled={isSyncing || !!analyzingTicker}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-500 transition-all text-[10px] font-black shadow-lg disabled:opacity-50"
        >
          <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
          {isSyncing ? 'SYNCING...' : 'REFRESH QUOTES'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {portfolio.map((item) => {
          const current = item.current_price || 0;
          const entry = item.entry_price;
          const pl = current > 0 ? (current - entry) * item.shares : 0;
          const plPct = current > 0 ? ((current - entry) / entry) * 100 : 0;
          const isGain = pl >= 0;
          const isExpanded = expandedTicker === item.ticker;
          const isAnalyzing = analyzingTicker === item.ticker;
          const rec = item.recommendation;

          return (
            <div key={item.ticker} className={`bg-gray-900 border rounded-3xl overflow-hidden transition-all shadow-xl group ${isExpanded ? 'border-blue-500/50 shadow-blue-500/5' : 'border-gray-800 hover:border-gray-700'}`}>
              <div className="p-8 flex flex-col lg:flex-row lg:items-center gap-8">
                {/* Basic Info & Verdict Header */}
                <div className="lg:w-1/4">
                  <div className="flex items-center gap-3">
                    <h3 className="text-3xl font-black text-white tracking-tighter group-hover:text-blue-400 transition-colors">{item.ticker}</h3>
                    {rec && (
                      <div className={`px-2 py-1 rounded-lg border text-[8px] font-black uppercase tracking-widest ${getActionColor(rec.finalAction)} animate-in fade-in zoom-in duration-500`}>
                        {rec.finalAction}
                      </div>
                    )}
                  </div>
                  {/* Dynamic Sync Status replaces Neural Node Feed */}
                  <div className="flex items-center gap-2 text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">
                    {current > 0 ? (
                      <>
                        <ShieldCheck size={10} className="text-green-500/50" />
                        <span className="text-green-500/70">Sync: Operational</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw size={10} className="text-blue-500/50 animate-spin" />
                        <span>Sync: Pending...</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Main Data Points Grid */}
                <div className="flex-1 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
                  <div className="space-y-1">
                    <p className="text-gray-600 text-[8px] uppercase font-black tracking-widest">Entry</p>
                    <p className="text-lg font-black text-white">${item.entry_price.toFixed(2)}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-gray-600 text-[8px] uppercase font-black tracking-widest">Live Quote</p>
                    <p className="text-lg font-black text-white">
                      {current > 0 ? `$${current.toFixed(2)}` : <span className="text-gray-700 animate-pulse">---</span>}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-gray-600 text-[8px] uppercase font-black tracking-widest">Total P/L</p>
                    <p className={`text-lg font-black ${isGain ? 'text-green-400' : 'text-red-400'}`}>
                      {current > 0 ? `${isGain ? '+' : ''}${pl.toLocaleString(undefined, { minimumFractionDigits: 0 })}` : '---'}
                    </p>
                    {current > 0 && (
                      <span className={`text-[10px] font-bold ${isGain ? 'text-green-500/70' : 'text-red-500/70'}`}>
                         ({isGain ? '+' : ''}{plPct.toFixed(1)}%)
                      </span>
                    )}
                  </div>
                  
                  {/* Strategic Price Targets promoted to main card */}
                  <div className="space-y-1 col-span-1 border-l border-gray-800/50 pl-4">
                    <p className="text-gray-600 text-[8px] uppercase font-black tracking-widest flex items-center gap-1">
                      <Target size={8} className="text-green-500" /> Target
                    </p>
                    <p className={`text-lg font-black ${rec ? 'text-green-400' : 'text-gray-800'}`}>
                      {rec?.targetPrice ? `$${rec.targetPrice.toFixed(2)}` : '---'}
                    </p>
                  </div>
                  <div className="space-y-1 col-span-1 border-l border-gray-800/50 pl-4">
                    <p className="text-gray-600 text-[8px] uppercase font-black tracking-widest flex items-center gap-1">
                      <ShieldAlert size={8} className="text-red-500" /> Stop
                    </p>
                    <p className={`text-lg font-black ${rec ? 'text-red-400' : 'text-gray-800'}`}>
                      {rec?.stopLoss ? `$${rec.stopLoss.toFixed(2)}` : '---'}
                    </p>
                  </div>
                  <div className="space-y-1 border-l border-gray-800/50 pl-4">
                    <p className="text-gray-600 text-[8px] uppercase font-black tracking-widest">Shares</p>
                    <p className="text-lg font-black text-white">{item.shares}</p>
                  </div>
                </div>

                {/* Action Trigger */}
                <div className="lg:w-auto relative">
                  <button 
                    onClick={() => isExpanded ? setExpandedTicker(null) : getRecommendation(item)}
                    disabled={!!analyzingTicker}
                    className={`w-full lg:w-48 overflow-hidden relative flex items-center justify-center gap-3 px-6 py-4 rounded-2xl text-[10px] font-black uppercase transition-all shadow-lg ${isExpanded ? 'bg-gray-800 text-white' : 'bg-blue-600 text-white hover:bg-blue-500 hover:scale-105 active:scale-95 disabled:opacity-50'}`}
                  >
                    {isAnalyzing && (
                      <div 
                        className="absolute left-0 top-0 bottom-0 bg-blue-400/30 transition-all duration-300 z-0" 
                        style={{ width: `${analysisProgress}%` }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2">
                      {isAnalyzing ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          {`${Math.round(analysisProgress)}% Processing`}
                        </>
                      ) : (
                        <>
                          <BrainCircuit size={14} />
                          {isExpanded ? 'Hide Intel' : 'Analyze Position'}
                        </>
                      )}
                    </span>
                  </button>
                </div>
              </div>

              {/* Advanced Intelligence Section (Expanded) */}
              {isExpanded && rec && (
                <div className="border-t border-gray-800 bg-black/40 p-8 space-y-10 animate-in slide-in-from-top-4 pb-12">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pb-6 border-b border-gray-800">
                    <div>
                       <h4 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                        <Crosshair size={14} className="text-purple-400" />
                        Neural Decision Logic
                       </h4>
                       <p className="text-2xl font-black text-white tracking-tight uppercase">
                         Institutional Verdict: <span className={`px-4 py-1 rounded-xl ml-2 border ${getActionColor(rec.finalAction)}`}>{rec.finalAction}</span>
                       </p>
                    </div>
                    <div className="bg-gray-800/50 p-4 rounded-2xl border border-gray-700 md:max-w-md">
                      <p className="text-[10px] text-gray-300 italic leading-relaxed">
                        <Info size={12} className="inline mr-2 text-blue-400" />
                        {rec.conclusion}
                      </p>
                    </div>
                  </div>

                  {/* 6-Layer Neural Feed */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div className="space-y-6">
                      <div className="bg-gray-900/50 border border-gray-800 p-5 rounded-2xl h-full hover:border-blue-500/20 transition-all group/layer">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400 group-hover/layer:bg-blue-500/20 transition-all">
                            <Activity size={16} />
                          </div>
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">1. Real-Time Data</span>
                        </div>
                        <p className="text-xs text-gray-400 leading-relaxed font-medium">{rec.layers.realTime}</p>
                      </div>
                      <div className="bg-gray-900/50 border border-gray-800 p-5 rounded-2xl h-full hover:border-yellow-500/20 transition-all group/layer">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-yellow-500/10 rounded-lg text-yellow-400 group-hover/layer:bg-yellow-500/20 transition-all">
                            <TrendingUp size={16} />
                          </div>
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">2. Momentum</span>
                        </div>
                        <p className="text-xs text-gray-400 leading-relaxed font-medium">{rec.layers.momentum}</p>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="bg-gray-900/50 border border-gray-800 p-5 rounded-2xl h-full hover:border-green-500/20 transition-all group/layer">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-green-500/10 rounded-lg text-green-400 group-hover/layer:bg-green-500/20 transition-all">
                            <LineChart size={16} />
                          </div>
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">3. Indicators</span>
                        </div>
                        <p className="text-xs text-gray-400 leading-relaxed font-medium">{rec.layers.indicators}</p>
                      </div>
                      <div className="bg-gray-900/50 border border-gray-800 p-5 rounded-2xl h-full hover:border-purple-500/20 transition-all group/layer">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-purple-500/10 rounded-lg text-purple-400 group-hover/layer:bg-purple-500/20 transition-all">
                            <Cpu size={16} />
                          </div>
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">4. ML Model</span>
                        </div>
                        <p className="text-xs text-gray-400 leading-relaxed font-medium">{rec.layers.mlModel}</p>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="bg-gray-900/50 border border-gray-800 p-5 rounded-2xl h-full hover:border-orange-500/20 transition-all group/layer">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-orange-500/10 rounded-lg text-orange-400 group-hover/layer:bg-orange-500/20 transition-all">
                            <MessageSquare size={16} />
                          </div>
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">5. Sentiment</span>
                        </div>
                        <p className="text-xs text-gray-400 leading-relaxed font-medium">{rec.layers.sentiment}</p>
                      </div>
                      <div className="bg-gray-900/50 border border-gray-800 p-5 rounded-2xl h-full hover:border-red-500/20 transition-all group/layer">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="p-2 bg-red-500/10 rounded-lg text-red-400 group-hover/layer:bg-red-500/20 transition-all">
                            <Layers size={16} />
                          </div>
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">6. Macro Overlay</span>
                        </div>
                        <p className="text-xs text-gray-400 leading-relaxed font-medium">{rec.layers.historical}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PortfolioModule;

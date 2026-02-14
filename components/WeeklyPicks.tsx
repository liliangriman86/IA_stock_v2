
import React, { useState, useCallback } from 'react';
import { Zap, BarChart2, Loader2, Info, RefreshCw, Clock, X, PlayCircle, Calendar } from 'lucide-react';
import { fetchComprehensiveAnalysis } from '../services/geminiService';
import { generateMarketData } from '../services/dataService';
import { PredictionResult, SentimentAnalysis } from '../types';
import Sparkline from './Sparkline';

export interface PickData {
  ticker: string;
  price: number;
  prediction: PredictionResult;
  sentiment: SentimentAnalysis;
  convictionScore: number;
  sparkline: { value: number }[];
}

interface WeeklyPicksProps {
  universe: string[];
  onUpdateUniverse: (newUniverse: string[]) => void;
  persistentPicks: PickData[];
  setPersistentPicks: (picks: PickData[]) => void;
  lastScanDate: Date | null;
  setLastScanDate: (date: Date) => void;
}

const WeeklyPicks: React.FC<WeeklyPicksProps> = ({ 
  universe, 
  onUpdateUniverse, 
  persistentPicks, 
  setPersistentPicks,
  lastScanDate,
  setLastScanDate
}) => {
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [newTicker, setNewTicker] = useState('');

  const processBatch = useCallback(async (force = false) => {
    if (universe.length === 0) {
      setPersistentPicks([]);
      setIsProcessing(false);
      return;
    }

    setIsProcessing(true);
    setLoadingProgress(0);
    const results: PickData[] = [];
    
    for (let i = 0; i < universe.length; i++) {
      const ticker = universe[i];
      try {
        const analysis = await fetchComprehensiveAnalysis(ticker, undefined, force);
        const marketData = generateMarketData(ticker, 30, analysis.price > 0 ? analysis.price : undefined);
        
        const sentimentFactor = (analysis.sentiment.overallScore + 1) / 2;
        const conviction = (analysis.prediction.pUp * 0.6) + (sentimentFactor * 0.4);

        results.push({
          ticker,
          price: analysis.price > 0 ? analysis.price : marketData[marketData.length - 1].close,
          prediction: analysis.prediction,
          sentiment: analysis.sentiment,
          convictionScore: conviction,
          sparkline: marketData.slice(-14).map(d => ({ value: d.close }))
        });
      } catch (e) {
        console.error(`Discovery error for ${ticker}`, e);
      }
      setLoadingProgress(((i + 1) / universe.length) * 100);
    }
    
    setPersistentPicks(results.sort((a, b) => b.convictionScore - a.convictionScore));
    setLastScanDate(new Date());
    setIsProcessing(false);
  }, [universe, setPersistentPicks, setLastScanDate]);

  const handleAddTicker = (e: React.FormEvent) => {
    e.preventDefault();
    const t = newTicker.trim().toUpperCase();
    if (t && !universe.includes(t)) {
      onUpdateUniverse([...universe, t]);
      setNewTicker('');
    }
  };

  const handleRemoveTicker = (t: string) => {
    onUpdateUniverse(universe.filter(item => item !== t));
  };

  return (
    <div className="space-y-8">
      <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 sm:p-8 backdrop-blur-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5">
           <Zap size={100} className="text-blue-500 rotate-12" />
        </div>
        
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 relative z-10">
          <div className="space-y-1">
            <h2 className="text-2xl font-black tracking-tighter text-white uppercase">Discovery Command</h2>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-gray-500 text-xs font-medium">Batch asset conviction analysis.</p>
              {lastScanDate && (
                <div className="flex items-center gap-1.5 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-lg">
                  <Calendar size={10} className="text-blue-400" />
                  <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest">
                    Last: {lastScanDate.toLocaleTimeString()}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
             <div className="bg-black/40 border border-gray-800 p-2 rounded-2xl flex flex-wrap gap-2 flex-1 lg:min-w-[300px] items-center">
                {universe.map(t => (
                  <span key={t} className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 px-2 py-1 rounded-lg text-[9px] font-black text-blue-400">
                    {t}
                    <button onClick={() => handleRemoveTicker(t)} disabled={isProcessing} className="hover:text-red-400 disabled:opacity-30">
                      <X size={10} />
                    </button>
                  </span>
                ))}
                <form onSubmit={handleAddTicker} className="flex-1">
                   <input 
                    type="text"
                    value={newTicker}
                    onChange={(e) => setNewTicker(e.target.value)}
                    disabled={isProcessing}
                    placeholder="Add Ticker..."
                    className="bg-transparent border-none focus:ring-0 text-[10px] font-bold text-white px-2"
                   />
                </form>
             </div>

             <button 
                onClick={() => processBatch(true)}
                disabled={isProcessing || universe.length === 0}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-500 transition-all text-[10px] font-black shadow-lg disabled:opacity-50"
              >
                <RefreshCw size={12} className={isProcessing ? 'animate-spin' : ''} />
                {isProcessing ? 'PROCESSING...' : 'RUN SCAN'}
              </button>
          </div>
        </div>
      </div>

      <div className="min-h-[300px]">
        {isProcessing && persistentPicks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <Loader2 className="text-blue-500 animate-spin" size={48} />
            <h3 className="text-xl font-black text-white uppercase tracking-tighter">Grounded Scan Active</h3>
            <div className="w-64 h-1.5 bg-gray-900 rounded-full overflow-hidden border border-gray-800">
              <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${loadingProgress}%` }} />
            </div>
          </div>
        ) : universe.length === 0 ? (
          <div className="p-20 border-2 border-dashed border-gray-800 rounded-3xl flex flex-col items-center justify-center text-center">
            <BarChart2 className="text-gray-700 mb-4" size={48} />
            <h3 className="text-xl font-black text-white uppercase tracking-tighter">Queue Empty</h3>
            <p className="text-gray-500 text-xs font-medium">Add symbols to initiate conviction analysis.</p>
          </div>
        ) : persistentPicks.length === 0 && !isProcessing ? (
          <div className="p-20 bg-gray-900/20 border-2 border-dashed border-gray-800 rounded-3xl flex flex-col items-center justify-center text-center">
            <PlayCircle className="text-blue-500 animate-pulse mb-4" size={48} />
            <h3 className="text-xl font-black text-white uppercase tracking-tighter">Cluster Ready</h3>
            <button onClick={() => processBatch(true)} className="mt-6 px-8 py-4 bg-white text-black rounded-xl text-xs font-black hover:bg-gray-200 transition-all">
              INITIATE PROTOCOL
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {persistentPicks.map((pick) => (
              <div key={pick.ticker} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-blue-500/40 transition-all flex flex-col h-full">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-black text-white">{pick.ticker}</h3>
                    <p className="text-[10px] font-mono font-bold text-gray-500">${pick.price.toLocaleString()}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[8px] font-black border uppercase ${pick.convictionScore > 0.6 ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
                    {pick.convictionScore > 0.75 ? 'Strong Buy' : pick.convictionScore > 0.6 ? 'Accumulate' : 'Neutral'}
                  </span>
                </div>

                <div className="mb-6"><Sparkline data={pick.sparkline} color={pick.convictionScore > 0.6 ? "#22c55e" : "#3b82f6"} /></div>

                <div className="space-y-4 mt-auto">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[8px] font-black text-gray-500 uppercase tracking-widest px-1">
                      <span>Conviction</span>
                      <span className="text-blue-400">{(pick.convictionScore * 100).toFixed(0)}%</span>
                    </div>
                    <div className="h-1 w-full bg-black rounded-full overflow-hidden border border-gray-800">
                      <div className="h-full bg-blue-500" style={{ width: `${pick.convictionScore * 100}%` }} />
                    </div>
                  </div>
                  <p className="text-[9px] text-gray-400 leading-relaxed italic line-clamp-3 bg-black/30 p-2 rounded-lg border border-gray-800">
                    {pick.prediction.reasoning}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WeeklyPicks;


import React from 'react';
import { PredictionResult, TradingSignal } from '../types';
import { TrendingUp, TrendingDown, Minus, Info, Target, Newspaper } from 'lucide-react';

interface PredictionPanelProps {
  prediction: PredictionResult;
  sentimentScore?: number;
}

const PredictionPanel: React.FC<PredictionPanelProps> = ({ prediction, sentimentScore }) => {
  const getSignalColor = (signal: TradingSignal) => {
    switch (signal) {
      case TradingSignal.BUY: return 'bg-green-500/20 text-green-400 border-green-500/30';
      case TradingSignal.SELL: return 'bg-red-500/20 text-red-400 border-red-500/30';
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };

  const Icon = prediction.signal === TradingSignal.BUY ? TrendingUp : prediction.signal === TradingSignal.SELL ? TrendingDown : Minus;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="p-4 border-b border-gray-800 flex justify-between items-center bg-gray-900/50">
        <h3 className="font-bold text-white flex items-center gap-2 text-sm">
          <Target size={16} className="text-blue-500" />
          QuantML Inference
        </h3>
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${getSignalColor(prediction.signal)} uppercase`}>
          {prediction.signal}
        </span>
      </div>
      
      <div className="p-5 space-y-6">
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 bg-black/50 border border-gray-800 rounded-lg">
            <p className="text-gray-500 text-[8px] uppercase font-bold mb-1">P(UP)</p>
            <p className="text-md font-bold text-green-400">{(prediction.pUp * 100).toFixed(0)}%</p>
          </div>
          <div className="p-3 bg-black/50 border border-gray-800 rounded-lg">
            <p className="text-gray-500 text-[8px] uppercase font-bold mb-1">P(DOWN)</p>
            <p className="text-md font-bold text-red-400">{(prediction.pDown * 100).toFixed(0)}%</p>
          </div>
          <div className="p-3 bg-black/50 border border-gray-800 rounded-lg">
            <p className="text-gray-500 text-[8px] uppercase font-bold mb-1 flex items-center gap-1"><Newspaper size={8} /> SENTIMENT</p>
            <p className="text-md font-bold text-purple-400">{sentimentScore !== undefined ? `${(sentimentScore * 100).toFixed(0)}%` : 'N/A'}</p>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-gray-500 text-[9px] uppercase font-bold mb-1">Expected 5D Return</p>
            <p className={`text-xl font-black flex items-center gap-2 ${prediction.predictedReturn >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              <Icon size={20} />
              {prediction.predictedReturn >= 0 ? '+' : ''}{(prediction.predictedReturn * 100).toFixed(2)}%
            </p>
          </div>
          <div className="text-right">
            <p className="text-gray-500 text-[9px] uppercase font-bold mb-1">Confidence</p>
            <p className="text-sm font-mono text-gray-300">{(prediction.confidence * 100).toFixed(0)}%</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex gap-2 p-3 bg-gray-800/30 rounded-lg border border-gray-700/30">
             <Info size={12} className="text-blue-500 shrink-0 mt-0.5" />
             <p className="text-gray-400 text-[10px] leading-relaxed italic line-clamp-2">{prediction.reasoning}</p>
          </div>
          
          <div className="space-y-2">
            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Weight Distribution</p>
            {prediction.featureImportance.slice(0, 3).map((f, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-[8px] text-gray-500 w-16 truncate uppercase font-bold">{f.feature}</span>
                <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500" style={{ width: `${f.importance * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PredictionPanel;


import React from 'react';
import { SentimentAnalysis } from '../types';
import { MessageSquare, TrendingUp, TrendingDown, Minus, Briefcase, Landmark, ShieldAlert, Globe } from 'lucide-react';

interface SentimentModuleProps {
  analysis: SentimentAnalysis;
}

const SentimentModule: React.FC<SentimentModuleProps> = ({ analysis }) => {
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Earnings': return <Briefcase size={10} />;
      case 'Fed': return <Landmark size={10} />;
      case 'Geopolitics': return <Globe size={10} />;
      case 'Regulation': return <ShieldAlert size={10} />;
      default: return <Globe size={10} />;
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-gray-800 flex justify-between items-center bg-gray-900/50">
        <h3 className="font-bold text-white flex items-center gap-2 text-sm">
          <MessageSquare size={16} className="text-purple-500" />
          Sentiment Suite
        </h3>
        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${analysis.overallScore > 0 ? 'text-green-400 border-green-400/20' : 'text-red-400 border-red-400/20'}`}>
          {(analysis.overallScore * 100).toFixed(0)}%
        </span>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {/* Fix: Explicitly cast entries to [string, number][] to avoid 'unknown' type errors during mapping */}
          {(Object.entries(analysis.categoryScores) as [string, number][]).map(([cat, score]) => (
            <div key={cat} className="p-2 bg-black/40 border border-gray-800 rounded-lg flex items-center justify-between">
              <span className="text-[9px] text-gray-500 uppercase font-bold">{cat}</span>
              <span className={`text-[9px] font-mono font-bold ${score > 0 ? 'text-green-400' : score < 0 ? 'text-red-400' : 'text-gray-400'}`}>
                {score > 0 ? '+' : ''}{score.toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <h4 className="text-[9px] font-black text-gray-600 uppercase tracking-[0.2em] border-l-2 border-purple-500 pl-2 mb-3">Key Catalysts</h4>
          {analysis.top5Points.map((point, i) => (
            <div key={i} className="flex gap-3 items-start p-2.5 bg-gray-800/20 border border-gray-700/30 rounded-xl hover:bg-gray-800/40 transition-all group">
              <div className="mt-0.5 p-1 bg-gray-900 border border-gray-700 rounded text-gray-500 group-hover:text-blue-400">
                {getCategoryIcon(point.category)}
              </div>
              <div className="flex-1">
                <p className="text-[10px] text-gray-300 leading-tight font-medium">
                  {point.text}
                </p>
              </div>
              <div className="shrink-0">
                {point.sentiment === 'positive' ? <TrendingUp size={10} className="text-green-400" /> : point.sentiment === 'negative' ? <TrendingDown size={10} className="text-red-400" /> : <Minus size={10} className="text-gray-500" />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SentimentModule;

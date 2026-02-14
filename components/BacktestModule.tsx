
import React from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { BacktestResult } from '../types';
import { Activity, ShieldAlert, Zap, TrendingUp, Filter } from 'lucide-react';

const BacktestModule: React.FC<{ result: BacktestResult; benchmark: BacktestResult }> = ({ result, benchmark }) => {
  const comparisonData = result.equityCurve.map((d, i) => ({
    date: d.date,
    mlStrategy: d.equity,
    ruleBased: benchmark.equityCurve[i]?.equity || 100
  }));

  const metrics = [
    { label: 'Return', ml: `${(result.totalReturn * 100).toFixed(1)}%`, rb: `${(benchmark.totalReturn * 100).toFixed(1)}%`, icon: <TrendingUp size={12}/> },
    { label: 'Sharpe', ml: result.sharpeRatio.toFixed(2), rb: benchmark.sharpeRatio.toFixed(2), icon: <Zap size={12}/> },
    { label: 'Drawdown', ml: `${(result.maxDrawdown * 100).toFixed(1)}%`, rb: `${(benchmark.maxDrawdown * 100).toFixed(1)}%`, icon: <ShieldAlert size={12}/> },
    { label: 'MOH Friction', ml: `-${(result.tradingOverhead * 100).toFixed(1)}%`, rb: '0.0%', icon: <Filter size={12}/> },
  ];

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <h3 className="text-lg font-black text-white uppercase tracking-tight">Protocol Backtest</h3>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Neural Cluster vs Baseline</p>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-2 text-[10px] font-bold">
            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
            <span className="text-gray-400">ML ENGINE</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold">
            <div className="w-2 h-2 bg-gray-600 rounded-full"></div>
            <span className="text-gray-500">RULESET</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {metrics.map((m, i) => (
          <div key={i} className="bg-black/50 p-4 rounded-xl border border-gray-800">
            <div className="flex items-center gap-2 text-gray-600 text-[8px] mb-2 uppercase font-black tracking-widest">
              {m.icon}
              {m.label}
            </div>
            <div className="flex justify-between items-end">
              <span className={`text-lg font-black leading-none ${m.label === 'MOH Friction' ? 'text-red-400' : 'text-blue-400'}`}>{m.ml}</span>
              <span className="text-[10px] font-bold text-gray-600 mb-0.5">{m.rb}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={comparisonData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="date" hide />
            <YAxis stroke="#4b5563" tick={{fontSize: 9}} domain={['auto', 'auto']} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '8px' }} />
            <Line type="monotone" dataKey="mlStrategy" stroke="#3b82f6" strokeWidth={2.5} dot={false} />
            <Line type="monotone" dataKey="ruleBased" stroke="#4b5563" strokeWidth={1.5} strokeDasharray="5 5" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default BacktestModule;

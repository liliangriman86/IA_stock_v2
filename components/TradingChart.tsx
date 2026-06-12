
import React from 'react';
import { 
  ComposedChart, 
  Line, 
  Area, 
  Bar, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  ReferenceLine
} from 'recharts';
import { PriceData } from '../types';

interface TradingChartProps {
  data: PriceData[];
  ticker: string;
}

const CustomRSITooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const val = payload[0].value;
    let status = 'Neutral';
    let statusColor = 'text-blue-400';
    if (val > 70) { status = 'Overbought'; statusColor = 'text-red-400'; }
    else if (val < 30) { status = 'Oversold'; statusColor = 'text-green-400'; }

    return (
      <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg shadow-xl text-[10px]">
        <p className="text-gray-500 font-bold mb-1">{label}</p>
        <div className="flex justify-between gap-4">
          <span className="text-white">RSI: <span className="font-mono">{val.toFixed(2)}</span></span>
          <span className={`font-black uppercase ${statusColor}`}>{status}</span>
        </div>
      </div>
    );
  }
  return null;
};

const CustomMACDTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const hist = payload.find((p: any) => p.dataKey === 'macdHist')?.value || 0;
    const macd = payload.find((p: any) => p.dataKey === 'macd')?.value || 0;
    const signal = payload.find((p: any) => p.dataKey === 'macdSignal')?.value || 0;
    const momentumColor = hist > 0 ? 'text-green-400' : 'text-red-400';

    return (
      <div className="bg-gray-950 border border-gray-800 p-3 rounded-lg shadow-xl text-[10px]">
        <p className="text-gray-500 font-bold mb-1">{label}</p>
        <div className="space-y-1">
          <div className="flex justify-between gap-4">
            <span className="text-white">MACD: <span className="font-mono">{macd.toFixed(3)}</span></span>
            <span className={`font-black uppercase ${momentumColor}`}>{hist > 0 ? 'Bullish' : 'Bearish'}</span>
          </div>
          <div className="flex justify-between text-gray-400">
            <span>Signal: {signal.toFixed(3)}</span>
            <span>Hist: {hist.toFixed(3)}</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const TradingChart: React.FC<TradingChartProps> = ({ data, ticker }) => {
  return (
    <div className="w-full flex flex-col gap-4 bg-gray-900/50 p-6 rounded-2xl border border-gray-800 backdrop-blur-sm">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xl font-black text-white flex items-center gap-3">
          <span className="bg-blue-600 px-3 py-1 rounded-lg text-xs uppercase tracking-widest shadow-lg shadow-blue-500/20">{ticker}</span>
          Technical Suite
        </h3>
        <div className="hidden sm:flex gap-4 text-[10px] font-bold text-gray-500 uppercase">
          <span className="flex items-center gap-1.5"><div className="w-2 h-2 bg-blue-500 rounded-full"></div> Price</span>
          <span className="flex items-center gap-1.5"><div className="w-2 h-2 bg-yellow-500 rounded-full"></div> SMA20</span>
          <span className="flex items-center gap-1.5"><div className="w-2 h-2 bg-purple-500 rounded-full"></div> SMA50</span>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data}>
            <defs>
              <linearGradient id="colorClose" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="date" hide />
            <YAxis yAxisId="left" orientation="left" stroke="#4b5563" domain={['auto', 'auto']} tick={{fontSize: 10}} axisLine={false} tickLine={false} />
            <YAxis yAxisId="right" orientation="right" stroke="#4b5563" domain={[0, (dataMax: number) => dataMax * 5]} hide />
            <Tooltip contentStyle={{ backgroundColor: '#030712', border: '1px solid #374151', borderRadius: '12px' }} />
            <Area yAxisId="left" type="monotone" dataKey="close" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorClose)" />
            <Line yAxisId="left" type="monotone" dataKey="sma20" stroke="#f59e0b" dot={false} strokeWidth={1.5} />
            <Line yAxisId="left" type="monotone" dataKey="sma50" stroke="#a855f7" dot={false} strokeWidth={1.5} />
            <Bar yAxisId="right" dataKey="volume" fill="#4b5563" opacity={0.1} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="h-[100px] w-full relative">
        <div className="absolute top-0 left-0 text-[9px] font-black text-gray-600 uppercase tracking-widest pl-2">RSI (14)</div>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="date" hide />
            <YAxis stroke="#4b5563" domain={[0, 100]} tick={{fontSize: 9}} ticks={[30, 70]} axisLine={false} tickLine={false} />
            <ReferenceLine y={70} stroke="#ef4444" strokeDasharray="3 3" opacity={0.5} />
            <ReferenceLine y={30} stroke="#22c55e" strokeDasharray="3 3" opacity={0.5} />
            <Tooltip content={<CustomRSITooltip />} />
            <Line type="monotone" dataKey="rsi" stroke="#6366f1" strokeWidth={1.5} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="h-[120px] w-full relative">
        <div className="absolute top-0 left-0 text-[9px] font-black text-gray-600 uppercase tracking-widest pl-2">MACD (12, 26, 9)</div>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="date" stroke="#4b5563" tick={{fontSize: 9}} minTickGap={40} axisLine={false} />
            <YAxis stroke="#4b5563" domain={['auto', 'auto']} tick={{fontSize: 9}} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomMACDTooltip />} />
            <Bar dataKey="macdHist">
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={(entry.macdHist || 0) > 0 ? '#22c55e' : '#ef4444'} opacity={0.4} />
              ))}
            </Bar>
            <Line type="monotone" dataKey="macd" stroke="#3b82f6" strokeWidth={1.5} dot={false} />
            <Line type="monotone" dataKey="macdSignal" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default TradingChart;

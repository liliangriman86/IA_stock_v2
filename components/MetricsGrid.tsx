
import React from 'react';
import { PriceData } from '../types';

interface MetricsGridProps {
  data: PriceData[];
}

const MetricsGrid: React.FC<MetricsGridProps> = ({ data }) => {
  const latest = data[data.length - 1];
  if (!latest) return null;

  const metrics = [
    { 
      label: 'Price', 
      value: `$${latest.close.toFixed(2)}`, 
      color: 'text-white'
    },
    { 
      label: 'RSI (14)', 
      value: latest.rsi?.toFixed(2) || 'N/A', 
      color: (latest.rsi || 50) > 70 ? 'text-red-400' : (latest.rsi || 50) < 30 ? 'text-green-400' : 'text-blue-400'
    },
    { 
      label: 'Volatility', 
      value: `${((latest.volatility || 0) * 100).toFixed(2)}%`, 
      color: 'text-yellow-400'
    },
    { 
      label: 'MACD Hist', 
      value: latest.macdHist?.toFixed(3) || '0', 
      color: (latest.macdHist || 0) > 0 ? 'text-green-400' : 'text-red-400'
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full">
      {metrics.map((m, i) => (
        <div key={i} className="bg-gray-900 border border-gray-800 p-4 rounded-xl">
          <p className="text-gray-500 text-[10px] font-bold uppercase mb-1 tracking-wider">{m.label}</p>
          <p className={`text-xl font-black ${m.color}`}>{m.value}</p>
        </div>
      ))}
    </div>
  );
};

export default MetricsGrid;

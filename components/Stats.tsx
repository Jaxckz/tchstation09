
import React, { useEffect, useState, useRef } from 'react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid,
  Legend
} from 'recharts';
import { db } from '../db';
import { DEFAULT_CATEGORIES, LogEntry, TodoEntry, OFFICE_AREAS } from '../types';
import { 
  format, 
  eachDayOfInterval, 
  isSameDay 
} from 'date-fns';
// Fix: Use specific submodule imports for functions reported as missing from the barrel export
import subDays from 'date-fns/subDays';
import startOfYear from 'date-fns/startOfYear';
import startOfWeek from 'date-fns/startOfWeek';
import { 
  Download, 
  TrendingUp,
  Box,
  RefreshCw,
  Loader2,
  Sparkles,
  ClipboardCheck,
  Building2,
  X
} from 'lucide-react';
import ExportManager from './ExportManager';
import { generateWeeklyReport } from '../services/geminiService';

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900 border border-slate-700 p-3 rounded-lg shadow-xl text-[10px] font-bold">
        <p className="text-slate-500 mb-1 uppercase tracking-widest">{payload[0].payload.name || payload[0].payload.date}</p>
        <p className="text-white">{payload[0].value} 项记录</p>
      </div>
    );
  }
  return null;
};

const Stats: React.FC<{ onCategoryClick: (cat: string) => void }> = ({ onCategoryClick }) => {
  const [pieData, setPieData] = useState<any[]>([]);
  const [officeData, setOfficeData] = useState<any[]>([]);
  const [activityData, setActivityData] = useState<any[]>([]);
  const [heatmapData, setHeatmapData] = useState<any[]>([]);
  const [showExportManager, setShowExportManager] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);

  const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#475569'];

  const fetchStats = async () => {
    const allLogs = await db.logs.toArray();
    
    // Category Weights
    const catCounts = DEFAULT_CATEGORIES.map(cat => ({
      name: cat,
      value: allLogs.filter(l => l.category === cat).length
    })).filter(c => c.value > 0);
    setPieData(catCounts);

    // Office Area breakdown
    const areas = [...new Set(allLogs.map(l => l.officeArea))];
    const areaCounts = areas.map(area => ({
      name: area || '未分类',
      value: allLogs.filter(l => l.officeArea === area).length
    }));
    setOfficeData(areaCounts);

    // Activity trend
    const last30Days = eachDayOfInterval({ start: subDays(new Date(), 29), end: new Date() });
    const activity = last30Days.map(date => ({
      date: format(date, 'MM/dd'),
      count: allLogs.filter(l => isSameDay(new Date(l.date), date)).length
    }));
    setActivityData(activity);

    // Heatmap
    const yearStart = startOfYear(new Date());
    const allDays = eachDayOfInterval({ start: yearStart, end: new Date() });
    const hData = allDays.map(day => {
      const count = allLogs.filter(l => isSameDay(new Date(l.date), day)).length;
      return {
        date: format(day, 'yyyy-MM-dd'),
        count,
        level: count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : 3
      };
    });
    setHeatmapData(hData);
  };

  useEffect(() => { fetchStats(); }, []);

  return (
    <div className="space-y-12 animate-in fade-in duration-500 pb-20">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-indigo-400 font-bold text-[10px] uppercase tracking-widest">
            <TrendingUp className="w-3.5 h-3.5" /> Technical Intelligence v6.0
          </div>
          <h2 className="text-3xl font-bold text-white tracking-tight">多维业务效能统计</h2>
          <p className="text-slate-500 font-medium text-sm">深度分析两地办公区运维负荷与影像存证分布。</p>
        </div>
        <div className="flex gap-3">
           <button 
             onClick={async () => {
                setIsGenerating(true);
                const logs = await db.logs.where('date').above(startOfWeek(new Date())).toArray();
                const tasks = await db.todos.where('createdAt').above(startOfWeek(new Date())).toArray();
                const report = await generateWeeklyReport(logs, tasks);
                setAiReport(report);
                setIsGenerating(false);
             }}
             className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 rounded-xl font-bold text-xs hover:bg-indigo-600 hover:text-white transition-all shadow-lg shadow-indigo-500/5"
           >
             {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
             AI 智慧周报
           </button>
           <button onClick={() => setShowExportManager(true)} className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-indigo-900/20 transition-all">
             <Download className="w-3.5 h-3.5" /> 归档导出
           </button>
        </div>
      </header>

      {aiReport && (
        <div className="bg-slate-900 border border-indigo-500/20 rounded-3xl p-8 space-y-6 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white flex items-center gap-3">
              <ClipboardCheck className="w-5 h-5 text-emerald-500" /> AI 辅助总结
            </h3>
            <button onClick={() => setAiReport(null)} className="text-slate-600 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <div className="prose prose-invert prose-sm max-w-none text-slate-300 bg-slate-950/50 p-6 rounded-2xl border border-slate-800/60 leading-relaxed whitespace-pre-wrap">
            {aiReport}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Office Area Breakdown */}
        <div className="bg-slate-900/50 border border-slate-800 p-8 rounded-2xl space-y-8 shadow-sm">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-3">
            <Building2 className="w-4 h-4 text-purple-400" /> 办公区域保障分布 (Office Area)
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={officeData} innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none">
                  {officeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[(index + 1) % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Workload Trend */}
        <div className="bg-slate-900/50 border border-slate-800 p-8 rounded-2xl space-y-8 shadow-sm">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-3">
            <TrendingUp className="w-4 h-4 text-indigo-400" /> 近 30 日运维趋势
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activityData}>
                <CartesianGrid vertical={false} stroke="#1e293b" />
                <XAxis dataKey="date" fontSize={9} stroke="#475569" />
                <YAxis fontSize={9} stroke="#475569" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-slate-900/50 border border-slate-800 p-8 rounded-2xl space-y-8 shadow-sm">
        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-3">
          <Box className="w-4 h-4 text-indigo-400" /> 全年活跃度矩阵
        </h3>
        <div className="overflow-x-auto pb-4 custom-scrollbar">
          <div className="grid grid-flow-col grid-rows-7 gap-1 min-w-[800px]">
            {heatmapData.map((day, idx) => (
              <div 
                key={idx}
                title={`${day.date}: ${day.count}`}
                className={`w-3 h-3 rounded-sm ${
                  day.level === 0 ? 'bg-slate-800/40' :
                  day.level === 1 ? 'bg-indigo-900/40' :
                  day.level === 2 ? 'bg-indigo-700/60' : 'bg-indigo-500'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {showExportManager && <ExportManager onClose={() => setShowExportManager(false)} />}
    </div>
  );
};

export default Stats;

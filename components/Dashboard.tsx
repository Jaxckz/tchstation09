
import React, { useEffect, useState } from 'react';
import { Globe, Building2, Files, ListTodo, ShieldAlert, ImageIcon, Radio, RefreshCw, ChevronRight, Activity, BarChart3, TrendingUp } from 'lucide-react';
import { db } from '../db';
import { LogEntry, OFFICE_AREAS, OfficeArea, DEFAULT_CATEGORIES } from '../types';
import { format } from 'date-fns';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';

interface DashboardProps {
  onLogClick: (id: number) => void;
  globalOfficeArea: OfficeArea | '全局概览';
  setGlobalOfficeArea: (area: OfficeArea | '全局概览') => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onLogClick, globalOfficeArea, setGlobalOfficeArea }) => {
  const [stats, setStats] = useState({ logCount: 0, pendingTasks: 0, securityEvents: 0, assetCount: 0 });
  const [recentLogs, setRecentLogs] = useState<LogEntry[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);

  const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#475569'];

  useEffect(() => {
    const fetchData = async () => {
      const isGlobal = globalOfficeArea === '全局概览';
      const logs = isGlobal ? await db.logs.toArray() : await db.logs.where('officeArea').equals(globalOfficeArea).toArray();
      const todos = isGlobal ? await db.todos.toArray() : await db.todos.where('officeArea').equals(globalOfficeArea).toArray();
      const images = await db.images.toArray();

      setStats({
        logCount: logs.length,
        pendingTasks: todos.filter(t => t.status !== 'completed').length,
        securityEvents: await db.securityLogs.count(),
        assetCount: images.length
      });
      setRecentLogs(logs.slice(-5).reverse());

      // 统计图表数据
      const catData = DEFAULT_CATEGORIES.map(cat => ({
        name: cat.slice(0, 4),
        count: logs.filter(l => l.category === cat).length
      })).filter(d => d.count > 0);
      setChartData(catData);
    };

    fetchData();
    const timer = setInterval(fetchData, 5000);
    return () => clearInterval(timer);
  }, [globalOfficeArea]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
           <div className="bg-slate-900 border border-slate-800 p-8 rounded-[2.5rem] flex flex-col md:flex-row justify-between items-center shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:scale-110 transition-transform"><Activity className="w-48 h-48" /></div>
              <div className="flex items-center gap-6 relative z-10">
                 <div className={`p-5 rounded-[2rem] bg-indigo-600 text-white shadow-2xl`}>
                   {globalOfficeArea === '全局概览' ? <Globe className="w-8 h-8" /> : <Building2 className="w-8 h-8" />}
                 </div>
                 <div className="space-y-1">
                   <h3 className="text-2xl font-black text-white tracking-tight">{globalOfficeArea} 态势概览</h3>
                   <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">Broadcast Operations Command</p>
                 </div>
              </div>
              <div className="flex bg-slate-950 p-1.5 rounded-[1.5rem] border border-slate-800 gap-1 mt-6 md:mt-0 relative z-10">
                 <button onClick={() => setGlobalOfficeArea('全局概览')} className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${globalOfficeArea === '全局概览' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>全域</button>
                 {OFFICE_AREAS.map(area => (
                   <button key={area} onClick={() => setGlobalOfficeArea(area)} className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${globalOfficeArea === area ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>{area.slice(0,2)}</button>
                 ))}
              </div>
           </div>

           <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: '运维记录', val: stats.logCount, icon: Files, color: 'text-blue-400', bg: 'bg-blue-500/10' },
                { label: '待办事项', val: stats.pendingTasks, icon: ListTodo, color: 'text-amber-400', bg: 'bg-amber-500/10' },
                { label: '安防事件', val: stats.securityEvents, icon: ShieldAlert, color: 'text-rose-500', bg: 'bg-rose-500/10' },
                { label: '影像存证', val: stats.assetCount, icon: ImageIcon, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
              ].map((item, i) => (
                <div key={i} className="bg-slate-900 border border-slate-800 p-6 rounded-[2rem] flex flex-col gap-4 hover:border-slate-700 transition-all shadow-sm">
                   <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.bg} ${item.color}`}><item.icon className="w-5 h-5" /></div>
                   <div>
                     <div className="text-3xl font-black text-white">{item.val}</div>
                     <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{item.label}</div>
                   </div>
                </div>
              ))}
           </div>
        </div>

        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 space-y-6 shadow-2xl relative overflow-hidden">
           <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2"><BarChart3 className="w-4 h-4 text-indigo-400" /> 核心业务分布图</h3>
           <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={chartData}>
                    <XAxis dataKey="name" hide />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', fontSize: '10px' }} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                       {chartData.map((entry, index) => (
                         <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                       ))}
                    </Bar>
                 </BarChart>
              </ResponsiveContainer>
           </div>
           <p className="text-[10px] text-slate-600 font-bold leading-relaxed">基于 P2P 分布式技术，全网节点已同步。当前数据物理存储于本机 IndexedDB。</p>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-2xl">
        <div className="p-8 border-b border-slate-800 bg-slate-800/10 flex justify-between items-center">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-3">
             <Activity className="w-4 h-4 text-indigo-500" /> 全网最新动态 (实时同步)
          </h3>
          <RefreshCw className="w-3.5 h-3.5 text-slate-700 animate-spin-slow" />
        </div>
        <div className="divide-y divide-slate-800/60">
          {recentLogs.map((log) => (
            <div key={log.id} onClick={() => onLogClick(log.id!)} className="p-7 flex items-center gap-8 hover:bg-slate-800/40 cursor-pointer transition-all group">
              <div className="w-14 h-14 rounded-[1.5rem] flex items-center justify-center bg-slate-950 border border-slate-800 text-slate-700 group-hover:text-indigo-400 transition-all"><Radio className="w-6 h-6" /></div>
              <div className="flex-1 space-y-1.5">
                <h4 className="font-bold text-slate-200 truncate text-base group-hover:text-white transition-colors">{log.title}</h4>
                <div className="flex items-center gap-4 text-[10px] font-black text-slate-600 uppercase tracking-widest">
                   <span className="text-indigo-500">{log.category}</span>
                   <span>•</span>
                   <span className="text-slate-500">{log.officeArea}</span>
                   <span>•</span>
                   <span className="font-mono">{format(new Date(log.date), 'MM-dd HH:mm')}</span>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-800 group-hover:translate-x-2 group-hover:text-indigo-400 transition-all" />
            </div>
          ))}
          {recentLogs.length === 0 && <div className="py-24 text-center text-slate-800 text-[11px] font-black uppercase tracking-[0.4em]">暂无实时运维动态</div>}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

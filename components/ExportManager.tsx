
import React, { useState, useEffect } from 'react';
import { 
  Download, FileJson, FileArchive, X, Calendar, Filter, Loader2, AlertCircle, Archive, ArrowRight, Database, FolderCheck
} from 'lucide-react';
import { db } from '../db';
import { LogEntry, DEFAULT_CATEGORIES } from '../types';
import { format, isWithinInterval, endOfDay } from 'date-fns';
import startOfDay from 'date-fns/startOfDay';
import JSZip from 'jszip';

interface ExportManagerProps {
  onClose: () => void;
}

const ExportManager: React.FC<ExportManagerProps> = ({ onClose }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState({
    start: format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd')
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    db.logs.toArray().then(setLogs);
  }, []);

  const getFilteredLogs = () => {
    return logs.filter(log => {
      const matchCat = selectedCategories.length === 0 || selectedCategories.includes(log.category);
      const matchDate = isWithinInterval(new Date(log.date), {
        start: startOfDay(new Date(dateRange.start)),
        end: endOfDay(new Date(dateRange.end))
      });
      return matchCat && matchDate;
    });
  };

  const handleExportStructuredArchive = async () => {
    setIsProcessing(true);
    setProgress(0);
    const targetLogs = getFilteredLogs();
    const zip = new JSZip();
    
    // 生成 JSON 总清单
    zip.file("全量日志清单.json", JSON.stringify(targetLogs, null, 2));

    const total = targetLogs.length;
    let count = 0;

    for (const log of targetLogs) {
      // 模拟文件夹结构：日期/标题
      const dateStr = format(new Date(log.date), 'yyyyMMdd');
      const safeTitle = log.title.replace(/[\\/:*?"<>|]/g, '_');
      const logPath = `${dateStr}/${safeTitle}`;
      
      // 写入日志文本描述
      const content = `标题: ${log.title}\n分类: ${log.category}\n办公区: ${log.officeArea}\n日期: ${format(new Date(log.date), 'yyyy-MM-dd')}\n\n详情:\n${log.content}\n\n操作项:\n${log.items.join('\n')}`;
      zip.file(`${logPath}/日志详情.txt`, content);

      // 写入物理附件
      if (log.attachments?.length) {
        for (const attId of log.attachments) {
          const fileData = await db.images.get(attId);
          if (fileData) {
            zip.file(`${logPath}/附件_${fileData.name}`, fileData.blob);
          }
        }
      }
      count++;
      setProgress(Math.round((count / total) * 100));
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `技术部物理归档_${format(new Date(), 'yyyyMMdd_HHmm')}.zip`;
    link.click();
    setIsProcessing(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in">
      <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl" onClick={onClose}></div>
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-2xl p-10 space-y-8 animate-in zoom-in-95">
          <header className="flex justify-between items-start">
             <div className="space-y-1">
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-3"><Archive className="w-5 h-5 text-indigo-400" /> 物理归档打包导出</h2>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-relaxed">系统将自动按 日期/标题 的层级结构打包您的日志与高清物理附件。</p>
             </div>
             <button onClick={onClose} className="p-2 text-slate-700 hover:text-white"><X className="w-6 h-6" /></button>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">时间轴筛选</label>
                <div className="space-y-2">
                   <input type="date" value={dateRange.start} onChange={e => setDateRange({...dateRange, start: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-white text-xs font-bold outline-none" />
                   <input type="date" value={dateRange.end} onChange={e => setDateRange({...dateRange, end: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-white text-xs font-bold outline-none" />
                </div>
             </div>
             <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">业务领域过滤</label>
                <div className="flex flex-wrap gap-2 max-h-[140px] overflow-y-auto custom-scrollbar p-1">
                   {DEFAULT_CATEGORIES.map(cat => (
                      <button key={cat} onClick={() => setSelectedCategories(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat])} className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border ${selectedCategories.includes(cat) ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-600'}`}>{cat}</button>
                   ))}
                </div>
             </div>
          </div>

          <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 flex items-center justify-between">
             <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-400 flex items-center justify-center"><FolderCheck className="w-6 h-6" /></div>
                <div>
                   <p className="text-sm font-black text-white">{getFilteredLogs().length} 项物理记录</p>
                   <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest">即将进行多层级打包</p>
                </div>
             </div>
             <div className="text-right">
                <span className="text-[8px] font-black text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20 uppercase tracking-widest">附件高清同步</span>
             </div>
          </div>

          <button 
            disabled={isProcessing || getFilteredLogs().length === 0}
            onClick={handleExportStructuredArchive}
            className="w-full py-5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-white rounded-2xl font-black shadow-xl flex items-center justify-center gap-4 transition-all"
          >
             {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
             {isProcessing ? `正在打包归档 (${progress}%)` : '立即下载物理归档包 (.zip)'}
          </button>
      </div>
    </div>
  );
};

export default ExportManager;

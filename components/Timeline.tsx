
import React, { useEffect, useState } from 'react';
import { db } from '../db';
import { LogEntry, OFFICE_AREAS, DEFAULT_CATEGORIES } from '../types';
import { format } from 'date-fns';
import zhCN from 'date-fns/locale/zh-CN';
import { 
  ChevronRight, 
  Clock,
  CheckCircle2,
  FileIcon,
  X,
  Download,
  FileText,
  FileCode,
  User,
  Trash2,
  AlertTriangle,
  Filter,
  Search,
  Eye,
  FileBox,
  History,
  ImageIcon
} from 'lucide-react';

const PreviewModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  attachment: { url: string, type: string, name: string } | null;
}> = ({ isOpen, onClose, attachment }) => {
  const [textContent, setTextContent] = useState<string | null>(null);

  useEffect(() => {
    if (attachment && (attachment.type.startsWith('text/') || attachment.type === 'text/csv')) {
      fetch(attachment.url).then(res => res.text()).then(setTextContent).catch(() => setTextContent("内容加载失败"));
    } else {
      setTextContent(null);
    }
  }, [attachment]);

  if (!isOpen || !attachment) return null;
  const isImage = attachment.type.startsWith('image/');
  const isPDF = attachment.type === 'application/pdf';
  const isText = attachment.type.startsWith('text/') || attachment.type === 'text/csv';

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 md:p-12 animate-in fade-in">
      <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-xl" onClick={onClose}></div>
      <div className="relative w-full max-w-6xl h-[85vh] flex flex-col animate-in zoom-in-95">
        <div className="flex items-center justify-between p-5 bg-slate-900 border-x border-t border-white/5 rounded-t-[2.5rem]">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                <FileText className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <span className="text-sm font-bold text-white block truncate max-w-xs">{attachment.name}</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{attachment.type}</span>
              </div>
           </div>
           <div className="flex items-center gap-3">
              <a href={attachment.url} download={attachment.name} className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-lg active:scale-95"><Download className="w-4 h-4" /> 离线下载</a>
              <button onClick={onClose} className="p-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-all"><X className="w-5 h-5" /></button>
           </div>
        </div>

        <div className="flex-1 bg-slate-950 border-x border-b border-white/5 rounded-b-[2.5rem] overflow-hidden flex items-center justify-center relative shadow-2xl">
          {isImage ? (
             <img src={attachment.url} className="max-w-full max-h-full object-contain p-8" alt="preview" />
          ) : isPDF ? (
             <iframe src={`${attachment.url}#toolbar=0`} className="w-full h-full border-none bg-white"></iframe>
          ) : isText ? (
             <div className="w-full h-full p-10 overflow-auto bg-slate-900/50 font-mono text-sm text-indigo-200/80 leading-relaxed whitespace-pre scroll-smooth">
                {textContent || '读取中...'}
             </div>
          ) : (
            <div className="text-center space-y-8 max-w-lg p-12 bg-slate-900 rounded-[3rem] border border-slate-800">
               <FileBox className="w-20 h-20 text-amber-500 mx-auto opacity-80" />
               <div className="space-y-3">
                  <h3 className="text-2xl font-black text-white">不支持原地预览</h3>
                  <p className="text-sm text-slate-500 leading-relaxed font-medium">Office 专用格式无法在浏览器中直接展示，请下载后使用本地 Office 软件查看。</p>
               </div>
               <a href={attachment.url} download={attachment.name} className="inline-flex items-center gap-3 px-10 py-4 bg-white text-slate-950 rounded-2xl font-black text-sm transition-all hover:scale-105 active:scale-95 shadow-xl">立即下载文件</a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Timeline: React.FC<{ onLogClick: (id: number) => void }> = ({ onLogClick }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<LogEntry[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [logAttachments, setLogAttachments] = useState<Record<string, {url: string, type: string, name: string}>>({});
  const [previewData, setPreviewData] = useState<{ url: string, type: string, name: string } | null>(null);
  
  const [filterOffice, setFilterOffice] = useState<string>('all');
  const [filterCat, setFilterCat] = useState<string>('all');

  useEffect(() => {
    fetchLogs();
  }, []);

  useEffect(() => {
    let result = [...logs];
    if (filterOffice !== 'all') result = result.filter(l => l.officeArea === filterOffice);
    if (filterCat !== 'all') result = result.filter(l => l.category === filterCat);
    setFilteredLogs(result);
  }, [logs, filterOffice, filterCat]);

  const fetchLogs = async () => {
    const data = await db.logs.orderBy('date').reverse().toArray();
    setLogs(data);
  };

  // Enhanced Deletion with explicit await and cascade image removal
  const deleteLog = async (id: number) => {
    if (confirm('核心警告：您正在物理擦除该运维记录。该操作将同步删除所有关联的本地附件文件。确认执行？')) {
      try {
        const numericId = Number(id);
        const targetLog = await db.logs.get(numericId);
        if (targetLog?.attachments?.length) {
          // 清理图片/文件表中的二进制 Blob
          await db.images.bulkDelete(targetLog.attachments);
        }
        // 执行物理记录删除
        await db.logs.delete(numericId);
        
        // Record Audit for deletion
        await db.auditLogs.add({
           username: sessionStorage.getItem('user_name') || 'System',
           action: 'SENSITIVE_DELETE',
           details: `Deleted Log Entry ID: ${numericId}`,
           ip: sessionStorage.getItem('client_ip') || 'Unknown',
           timestamp: new Date()
        });

        // 彻底刷新视图状态
        setExpandedId(null);
        await fetchLogs();
      } catch (err) {
        console.error("Critical Deletion Failure:", err);
        alert("数据库删除请求失败。");
      }
    }
  };

  const loadAttachments = async (log: LogEntry) => {
    const newUrls: Record<string, {url: string, type: string, name: string}> = {};
    if (!log.attachments) return;
    for (const id of log.attachments) {
      if (!logAttachments[id]) {
        const file = await db.images.get(id);
        if (file) newUrls[id] = { url: URL.createObjectURL(file.blob), type: file.type, name: file.name };
      }
    }
    setLogAttachments(prev => ({ ...prev, ...newUrls }));
  };

  const toggleExpand = (log: LogEntry) => {
    if (expandedId === log.id) setExpandedId(null);
    else {
      setExpandedId(log.id || null);
      if (log.attachments?.length) loadAttachments(log);
    }
  };

  const groupedLogs: Record<string, LogEntry[]> = {};
  filteredLogs.forEach(log => {
    const month = format(new Date(log.date), 'yyyy年MM月', { locale: zhCN });
    if (!groupedLogs[month]) groupedLogs[month] = [];
    groupedLogs[month].push(log);
  });

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-20 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="text-left space-y-2">
          <h2 className="text-4xl font-black text-white tracking-tighter">日志追溯 (Timeline)</h2>
          <p className="text-slate-500 font-medium text-sm">系统化追踪两地办公区的业务日志、维保路径与资产变更，支持附件深度检索。</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 bg-slate-900/50 p-2.5 rounded-2xl border border-slate-800 shadow-xl backdrop-blur-md">
           <div className="flex items-center gap-3 px-4 border-r border-slate-800">
             <Filter className="w-4 h-4 text-indigo-400" />
             <select value={filterOffice} onChange={e => setFilterOffice(e.target.value)} className="bg-transparent text-[11px] font-black text-slate-300 outline-none uppercase tracking-widest">
                <option value="all">全域业务视图</option>
                {OFFICE_AREAS.map(o => <option key={o} value={o}>{o}</option>)}
             </select>
           </div>
           <div className="flex items-center gap-3 px-4">
             <Search className="w-4 h-4 text-indigo-400" />
             <select value={filterCat} onChange={e => setFilterCat(e.target.value)} className="bg-transparent text-[11px] font-black text-slate-300 outline-none uppercase tracking-widest">
                <option value="all">所有业务分类</option>
                {DEFAULT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
             </select>
           </div>
        </div>
      </header>

      {Object.keys(groupedLogs).length > 0 ? Object.entries(groupedLogs).map(([month, monthLogs]) => (
        <div key={month} className="space-y-6">
          <div className="flex items-center gap-4">
            <h3 className="text-xs font-black text-indigo-400 bg-indigo-500/10 px-5 py-2 rounded-xl border border-indigo-500/10 tracking-[0.2em]">{month}</h3>
            <div className="flex-1 h-px bg-gradient-to-r from-indigo-500/20 to-transparent"></div>
          </div>
          <div className="relative pl-10 space-y-8 before:absolute before:left-4 before:top-4 before:bottom-0 before:w-0.5 before:bg-slate-800/40">
            {monthLogs.map((log) => (
              <div key={log.id} className="relative">
                <div className={`absolute -left-[32px] top-2.5 w-4 h-4 rounded-full border-2 border-slate-950 z-10 ${log.isCritical ? 'bg-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.4)]' : 'bg-indigo-500'}`} />
                <div onClick={() => toggleExpand(log)} className={`bg-slate-900/40 rounded-3xl border transition-all duration-300 ${expandedId === log.id ? 'border-indigo-500/40 bg-slate-900/80 p-8 shadow-2xl scale-[1.02]' : 'border-slate-800/60 p-6 hover:border-slate-700 hover:bg-slate-800/20'} cursor-pointer`}>
                  <div className="flex justify-between items-start gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-4">
                        <span className="text-2xl font-black text-slate-700 w-10">{format(new Date(log.date), 'dd')}</span>
                        <h4 className="font-black text-slate-100 text-lg tracking-tight group-hover:text-white transition-colors">{log.title}</h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 pl-14">
                         <span className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase bg-slate-800 text-slate-400 border border-white/5">{log.officeArea}</span>
                         {log.category && <span className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase bg-indigo-500/10 text-indigo-400 border border-indigo-500/10">{log.category}</span>}
                         <div className="flex items-center gap-1.5 text-[9px] font-black text-indigo-400/80 bg-indigo-500/5 px-2.5 py-1 rounded-lg border border-indigo-500/10 tracking-widest"><User className="w-3 h-3" /><span>{log.author}</span></div>
                      </div>
                    </div>
                    <ChevronRight className={`w-6 h-6 text-slate-700 transition-transform duration-300 ${expandedId === log.id ? 'rotate-90 text-indigo-400' : ''}`} />
                  </div>

                  {expandedId === log.id && (
                    <div className="mt-8 pt-8 border-t border-slate-800/60 space-y-8 animate-in slide-in-from-top-4">
                      {log.items?.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {log.items.map((item, i) => (
                            <div key={i} className="flex gap-3 items-center bg-slate-950/40 p-4 rounded-2xl border border-slate-800/60"><CheckCircle2 className="w-5 h-5 text-emerald-500 flex-none" /><p className="text-slate-300 text-xs font-bold leading-relaxed">{item}</p></div>
                          ))}
                        </div>
                      )}
                      <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800/60 shadow-inner"><p className="text-slate-400 text-sm italic font-medium leading-relaxed whitespace-pre-wrap">{log.content || "无详细业务描述内容"}</p></div>
                      
                      {log.attachments?.length > 0 && (
                        <div className="space-y-4">
                           <p className="text-[9px] font-black text-slate-600 uppercase tracking-widest">关联影像与存证附件 ({log.attachments.length})</p>
                           <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                              {log.attachments.map(attId => {
                                const att = logAttachments[attId];
                                if (!att) return <div key={attId} className="aspect-video bg-slate-800/40 rounded-2xl animate-pulse" />;
                                return (
                                  <div key={attId} onClick={(e) => { e.stopPropagation(); setPreviewData(att); }} className="aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 hover:border-indigo-500 transition-all cursor-pointer relative group shadow-lg">
                                    {att.type.startsWith('image/') ? (
                                      <img src={att.url} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                    ) : (
                                      <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-slate-950 group-hover:bg-slate-900 transition-colors">
                                         <FileText className="w-8 h-8 text-slate-700 mb-2" />
                                         <span className="text-[8px] text-slate-600 font-black uppercase truncate w-full text-center px-1">{att.name}</span>
                                      </div>
                                    )}
                                    <div className="absolute inset-0 bg-indigo-600/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                       <Eye className="w-6 h-6 text-white shadow-2xl" />
                                    </div>
                                  </div>
                                );
                              })}
                           </div>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-6 border-t border-slate-800/60">
                        <span className="text-[10px] font-black text-slate-600 flex items-center gap-2 uppercase tracking-widest"><Clock className="w-4 h-4" /> 提交时刻: {format(new Date(log.createdAt), 'HH:mm:ss')}</span>
                        <div className="flex items-center gap-6">
                           <button onClick={(e) => { e.stopPropagation(); onLogClick(log.id!); }} className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] hover:text-white transition-colors">检索记录详情</button>
                           <button onClick={(e) => { e.stopPropagation(); deleteLog(log.id!); }} className="flex items-center gap-2 text-[10px] font-black text-rose-500 uppercase tracking-[0.2em] hover:text-rose-400 transition-colors"><Trash2 className="w-4 h-4" /> 物理彻底销毁</button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )) : (
        <div className="py-52 text-center opacity-20 text-[11px] font-black uppercase tracking-[0.5em] flex flex-col items-center gap-8">
           <div className="w-20 h-20 bg-slate-900 rounded-full flex items-center justify-center border border-slate-800 shadow-2xl">
              <History className="w-8 h-8 text-slate-800" />
           </div>
           <span>暂无匹配的历史日志记录</span>
        </div>
      )}
      <PreviewModal isOpen={!!previewData} onClose={() => setPreviewData(null)} attachment={previewData} />
    </div>
  );
};

export default Timeline;

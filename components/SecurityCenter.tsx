import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldAlert, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  X, 
  Check, 
  MapPin, 
  CheckSquare, 
  Square, 
  User, 
  ImageIcon, 
  Paperclip, 
  Loader2 
} from 'lucide-react';
import { db } from '../db';
import { 
  SecurityLogEntry, 
  SecurityEventType, 
  SecuritySeverity, 
  SecurityStatus, 
  OfficeArea,
  SECURITY_EVENT_TYPES,
  OFFICE_AREAS
} from '../types';
import { format, isWithinInterval, endOfDay } from 'date-fns';
import startOfDay from 'date-fns/startOfDay';
import { syncService } from '../services/syncService';
import { storageService } from '../services/storageService';

interface SecurityCenterProps {
  globalOfficeArea?: OfficeArea;
  currentUser: string;
}

const SecurityCenter: React.FC<SecurityCenterProps> = ({ globalOfficeArea, currentUser }) => {
  const [logs, setLogs] = useState<SecurityLogEntry[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [filterType, setFilterType] = useState<string>('all');
  const [dateRange, setDateRange] = useState({ 
    start: format(startOfDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), 'yyyy-MM-dd'), 
    end: format(endOfDay(new Date()), 'yyyy-MM-dd') 
  });
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [tempAttachments, setTempAttachments] = useState<{id: string, url: string, name: string, type: string, blob: Blob, previewBlob: Blob}[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFiles = async (files: File[]) => {
    setIsProcessing(true);
    const newFiles = await Promise.all(files.map(async (file: File) => {
      const id = crypto.randomUUID();
      const isImage = file.type.startsWith('image/');
      const previewBlob = isImage ? await storageService.compressForPreview(file) : file;
      return { id, url: isImage ? URL.createObjectURL(previewBlob) : '', name: file.name, type: file.type, blob: file, previewBlob };
    }));
    setTempAttachments(prev => [...prev, ...newFiles]);
    setIsProcessing(false);
  };

  const getInitialOffice = () => {
    if (globalOfficeArea && globalOfficeArea !== ('全局概览' as any)) return globalOfficeArea;
    return OFFICE_AREAS[0]; 
  };

  const initialFormState: Partial<SecurityLogEntry> = {
    eventType: SECURITY_EVENT_TYPES[0],
    severity: 'medium',
    status: 'pending',
    location: '', 
    officeArea: getInitialOffice(),
    sourceIp: '',
    targetIp: '',
    description: '',
    actionTaken: '',
    attachments: []
  };

  const [formData, setFormData] = useState<Partial<SecurityLogEntry>>(initialFormState);

  useEffect(() => {
    loadLogs();
  }, [globalOfficeArea, filterType, dateRange]);

  const loadLogs = async () => {
    let collection;
    if (globalOfficeArea && globalOfficeArea !== ('全局概览' as any)) {
      collection = db.securityLogs.where('officeArea').equals(globalOfficeArea).reverse();
    } else {
      collection = db.securityLogs.orderBy('timestamp').reverse();
    }
    
    let data = await collection.toArray();
    if (filterType !== 'all') data = data.filter(l => l.eventType === filterType);
    if (dateRange.start && dateRange.end) {
      data = data.filter(l => isWithinInterval(new Date(l.timestamp), {
        start: startOfDay(new Date(dateRange.start)),
        end: endOfDay(new Date(dateRange.end))
      }));
    }
    setLogs(data);
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.sourceIp || !formData.location) {
      alert("请填写源 IP 及具体物理位置（自定义输入）");
      return;
    }

    setIsProcessing(true);
    const auditTime = new Date();
    const subPath = `SecurityAudit/${format(auditTime, 'yyyy-MM-dd')}/${formData.eventType}`;

    const attachmentIds = [];
    for (const att of tempAttachments) {
       await storageService.saveOriginalFile(att.blob, subPath, att.name);
       await db.images.put({ id: att.id, blob: att.previewBlob, name: att.name, type: att.type });
       attachmentIds.push(att.id);
    }

    const newLog: SecurityLogEntry = {
      ...(formData as SecurityLogEntry),
      attachments: attachmentIds,
      timestamp: auditTime,
      createdAt: new Date(),
      author: currentUser
    };

    try {
      await db.securityLogs.add(newLog);
      await syncService.sendSecurity(newLog);
      setFormData(initialFormState);
      setTempAttachments([]);
      setShowAddForm(false);
      await loadLogs();
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleSelect = (id: number | undefined) => {
    if (id === undefined) return;
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === logs.length && logs.length > 0) {
      setSelectedIds(new Set());
    } else {
      const allIds = logs.map(l => l.id).filter((id): id is number => id !== undefined);
      setSelectedIds(new Set(allIds));
    }
  };

  const deleteSelected = async () => {
    if (!confirm(`确定删除选中的 ${selectedIds.size} 条记录？`)) return;
    await db.securityLogs.bulkDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
    await loadLogs();
  };

  const updateSelectedStatus = async (status: SecurityStatus) => {
    await db.securityLogs.where('id').anyOf(Array.from(selectedIds)).modify({ status });
    setSelectedIds(new Set());
    await loadLogs();
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-40">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">安防审计合规中心</span>
          </div>
          <h2 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <ShieldAlert className="w-8 h-8 text-rose-500" /> 网络安全审计
          </h2>
        </div>
        <button onClick={() => setShowAddForm(true)} className="px-6 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-bold text-xs shadow-lg flex items-center gap-2 transition-all active:scale-95">
          <Plus className="w-4 h-4" /> 录入安全事件
        </button>
      </header>

      <div className="bg-slate-900/40 border border-slate-800 p-6 rounded-[2rem] flex flex-wrap items-center justify-between gap-6 backdrop-blur-sm shadow-sm">
         <div className="flex flex-wrap items-center gap-6">
            <div className="space-y-1.5">
               <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest ml-1">事件分类</span>
               <select value={filterType} onChange={e => setFilterType(e.target.value)} className="bg-slate-950 px-4 py-2.5 rounded-xl border border-slate-800 text-xs font-bold text-slate-300 outline-none w-44 focus:border-indigo-500">
                  <option value="all">全量事件</option>
                  {SECURITY_EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
               </select>
            </div>
         </div>
         <div className="flex items-center gap-3">
            <button onClick={() => setSelectedIds(new Set())} className="text-xs text-slate-500 hover:text-white px-2">清空选择</button>
         </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-[2rem] overflow-hidden shadow-xl">
          <div className="grid grid-cols-12 bg-slate-800/30 p-5 text-[9px] font-bold text-slate-600 uppercase tracking-[0.2em] border-b border-slate-800">
            <div className="col-span-1 flex items-center justify-center">
               <button onClick={toggleSelectAll} className="text-slate-500 hover:text-indigo-400 transition-colors">
                  {selectedIds.size === logs.length && logs.length > 0 ? <CheckSquare className="w-4 h-4 text-indigo-500" /> : <Square className="w-4 h-4" />}
               </button>
            </div>
            <div className="col-span-2">审计员</div>
            <div className="col-span-3">向量 (SRC {'->'} DST)</div>
            <div className="col-span-2">物理位置</div>
            <div className="col-span-2">状态</div>
            <div className="col-span-2 text-right">时间</div>
          </div>
          <div className="divide-y divide-slate-800/40">
            {logs.length > 0 ? logs.map(log => (
              <div key={log.id} onClick={() => toggleSelect(log.id)} className={`grid grid-cols-12 p-6 items-center hover:bg-slate-800/20 cursor-pointer group transition-all ${log.id !== undefined && selectedIds.has(log.id) ? 'bg-rose-500/5' : ''}`}>
                  <div className="col-span-1 flex justify-center">
                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${log.id !== undefined && selectedIds.has(log.id) ? 'bg-rose-600 border-rose-500 shadow-lg' : 'border-slate-800 bg-slate-950 group-hover:border-slate-600'}`}>
                        {log.id !== undefined && selectedIds.has(log.id) && <Check className="w-3.5 h-3.5 text-white" />}
                    </div>
                  </div>
                  <div className="col-span-2 space-y-1.5">
                    <div className="text-xs font-bold text-white truncate"><User className="w-3 h-3 inline mr-1 text-slate-500" /> {log.author}</div>
                    <span className={`text-[8px] px-2 py-0.5 rounded-md font-bold uppercase ${log.severity === 'critical' ? 'bg-rose-500 text-white' : 'bg-amber-500 text-slate-900'}`}>{log.severity}</span>
                  </div>
                  <div className="col-span-3 font-mono text-[11px]">
                     <span className="text-rose-400">{log.sourceIp}</span> {'->'} <span className="text-emerald-500">{log.targetIp}</span>
                  </div>
                  <div className="col-span-2 text-xs font-bold text-slate-300 uppercase truncate">{log.location}</div>
                  <div className="col-span-2">
                    <span className={`text-[9px] font-bold px-2.5 py-1 rounded-lg border flex items-center gap-1.5 w-fit ${log.status === 'resolved' ? 'bg-emerald-500/5 text-emerald-500 border-emerald-500/20' : 'bg-rose-500/5 text-rose-500 border-rose-500/20'}`}>
                        {log.status === 'resolved' ? '已闭环' : '待处理'}
                    </span>
                  </div>
                  <div className="col-span-2 text-right space-y-0.5">
                    <div className="text-xs text-slate-300 font-bold">{format(log.timestamp, 'HH:mm:ss')}</div>
                    <div className="text-[9px] text-slate-600 font-bold uppercase">{format(log.timestamp, 'yyyy-MM-dd')}</div>
                  </div>
              </div>
            )) : <div className="py-28 text-center text-slate-800 uppercase text-[10px] font-bold tracking-widest">无审计记录</div>}
          </div>
      </div>

      {showAddForm && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 md:p-6 animate-in fade-in">
           <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md" onClick={() => setShowAddForm(false)}></div>
           <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] animate-in zoom-in-95">
              <div className="flex items-center justify-between border-b border-slate-800 p-8">
                 <h3 className="text-2xl font-black text-white flex items-center gap-4"><ShieldAlert className="w-8 h-8 text-rose-500" /> 安全审计录入</h3>
                 <button onClick={() => setShowAddForm(false)} className="p-3 bg-slate-950 rounded-2xl text-slate-500 hover:text-white transition-all"><X className="w-6 h-6" /></button>
              </div>

              <form onSubmit={handleAddLog} className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-8">
                 <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-8 space-y-8">
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-2">
                             <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">事件分类类型</label>
                             <select value={formData.eventType} onChange={e => setFormData({...formData, eventType: e.target.value as SecurityEventType})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-200 outline-none focus:border-rose-500">
                                {SECURITY_EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                             </select>
                          </div>
                          <div className="space-y-2">
                             <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">威胁级别</label>
                             <select value={formData.severity} onChange={e => setFormData({...formData, severity: e.target.value as SecuritySeverity})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-200 outline-none focus:border-rose-500">
                                <option value="low">Low</option>
                                <option value="medium">Medium</option>
                                <option value="high">High</option>
                                <option value="critical">Critical</option>
                             </select>
                          </div>
                       </div>

                       <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div className="space-y-2">
                             <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">源 IP (SRC)</label>
                             <input type="text" value={formData.sourceIp} onChange={e => setFormData({...formData, sourceIp: e.target.value})} placeholder="0.0.0.0" className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-rose-500 font-mono outline-none focus:border-rose-500" />
                          </div>
                          <div className="space-y-2">
                             <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">目标 IP (DST)</label>
                             <input type="text" value={formData.targetIp} onChange={e => setFormData({...formData, targetIp: e.target.value})} placeholder="10.0.0.1" className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-emerald-500 font-mono outline-none focus:border-rose-500" />
                          </div>
                          <div className="space-y-2">
                             <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">物理位置 (自定义输入)</label>
                             <div className="relative">
                                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                                <input 
                                  type="text" 
                                  value={formData.location} 
                                  onChange={e => setFormData({...formData, location: e.target.value})} 
                                  placeholder="输入具体房间或点位..." 
                                  className="w-full bg-slate-950 border border-slate-800 p-4 pl-12 rounded-2xl text-slate-200 outline-none focus:border-rose-500" 
                                />
                             </div>
                          </div>
                       </div>

                       <div className="space-y-6">
                          <div className="space-y-2">
                             <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">详细详情描述</label>
                             <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} rows={3} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-200 outline-none resize-none focus:border-rose-500" placeholder="记录异常情况..." />
                          </div>
                          <div className="space-y-2">
                             <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">处置措施</label>
                             <textarea value={formData.actionTaken} onChange={e => setFormData({...formData, actionTaken: e.target.value})} rows={3} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-emerald-500 outline-none resize-none focus:border-rose-500" placeholder="采取了哪些拦截操作..." />
                          </div>
                       </div>
                    </div>

                    <div className="lg:col-span-4 space-y-6">
                       <div className="bg-slate-950 border border-slate-800 rounded-3xl p-6 space-y-5">
                          <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2"><ImageIcon className="w-4 h-4 text-rose-500" /> 现场存证</h4>
                          <div className="grid grid-cols-2 gap-3">
                             {tempAttachments.map(att => (
                               <div key={att.id} className="bg-slate-900 border border-slate-800 rounded-xl p-2 group relative">
                                  <div className="aspect-square w-full rounded-lg bg-slate-950 flex items-center justify-center overflow-hidden">
                                    {att.url && <img src={att.url} className="w-full h-full object-cover" />}
                                  </div>
                                  <button type="button" onClick={() => setTempAttachments(prev => prev.filter(a => a.id !== att.id))} className="absolute right-1 top-1 p-1 bg-rose-600 rounded-lg text-white opacity-0 group-hover:opacity-100"><Trash2 className="w-3 h-3" /></button>
                               </div>
                             ))}
                          </div>
                          <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full py-3 border border-dashed border-slate-800 rounded-xl text-[10px] font-bold text-slate-500 hover:text-white transition-all uppercase flex items-center justify-center gap-2">
                             <Paperclip className="w-3.5 h-3.5" /> 上传图片
                          </button>
                          <input type="file" ref={fileInputRef} onChange={(e) => e.target.files && processFiles(Array.from(e.target.files))} multiple className="hidden" accept="image/*" />
                       </div>
                    </div>
                 </div>

                 <div className="flex gap-4 pt-4 pb-12">
                    <button type="button" onClick={() => setShowAddForm(false)} className="flex-1 py-4 bg-slate-950 text-slate-500 border border-slate-800 rounded-2xl font-bold">取消</button>
                    <button type="submit" disabled={isProcessing} className="flex-[2] py-4 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-2xl font-black shadow-xl flex items-center justify-center gap-3">
                       {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                       保存审计记录
                    </button>
                 </div>
              </form>
           </div>
        </div>
      )}
    </div>
  );
};

export default SecurityCenter;

import React, { useState, useRef } from 'react';
import { X, Save, Plus, Trash2, ChevronLeft, Loader2, UploadCloud, HardDrive, ListChecks, GripVertical } from 'lucide-react';
import { db } from '../db';
import { LogEntry, OFFICE_AREAS } from '../types';
import { syncService } from '../services/syncService';
import { storageService } from '../services/storageService';
import { format } from 'date-fns';

interface LogFormProps {
  onSuccess: () => void;
  initialData?: LogEntry;
  currentUser: string;
}

const LogForm: React.FC<LogFormProps> = ({ onSuccess, initialData, currentUser }) => {
  const [title, setTitle] = useState(initialData?.title || '');
  const [content, setContent] = useState(initialData?.content || '');
  const [items, setItems] = useState<string[]>(initialData?.items || ['']);
  const [category, setCategory] = useState(initialData?.category || '');
  const [officeArea, setOfficeArea] = useState(initialData?.officeArea || OFFICE_AREAS[0]);
  const [date, setDate] = useState(initialData?.date ? new Date(initialData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
  const [isSaving, setIsSaving] = useState(false);
  const [tempAttachments, setTempAttachments] = useState<{id: string, url: string, name: string, type: string, blob: Blob, previewBlob: Blob}[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFiles = async (files: File[]) => {
    setIsSaving(true);
    const newFiles = await Promise.all(files.map(async (file: File) => {
      const id = crypto.randomUUID();
      const isImage = file.type.startsWith('image/');
      const previewBlob = isImage ? await storageService.compressForPreview(file) : file;
      return { id, url: isImage ? URL.createObjectURL(previewBlob) : '', name: file.name, type: file.type, blob: file, previewBlob };
    }));
    setTempAttachments(prev => [...prev, ...newFiles]);
    setIsSaving(false);
  };

  const addItem = () => setItems([...items, '']);
  const removeItem = (idx: number) => setItems(items.filter((_, i) => i !== idx));
  const updateItem = (idx: number, val: string) => {
    const next = [...items];
    next[idx] = val;
    setItems(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);
    
    const logEntry: LogEntry = {
      title,
      content,
      items: items.filter(i => i.trim() !== ''),
      category,
      officeArea,
      date: new Date(date),
      attachments: tempAttachments.map(a => a.id),
      createdAt: initialData?.createdAt || new Date(),
      updatedAt: new Date(),
      author: currentUser
    };

    const subPath = `${format(new Date(date), 'yyyy-MM-dd')}/${title.replace(/[\\/:*?"<>|]/g, '_')}`;
    for (const att of tempAttachments) {
       await storageService.saveOriginalFile(att.blob, subPath, att.name);
       await db.images.put({ id: att.id, blob: att.previewBlob, name: att.name, type: att.type });
    }

    if (initialData?.id) await db.logs.update(initialData.id, logEntry as any);
    else await db.logs.add(logEntry);
    
    await syncService.sendLog(logEntry);
    onSuccess();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 animate-in fade-in">
      <header className="flex items-center justify-between py-6">
        <button onClick={onSuccess} className="text-slate-500 hover:text-slate-200 flex items-center gap-2 font-bold text-sm">
          <ChevronLeft className="w-5 h-5" /> 返回
        </button>
        <h2 className="text-xl font-bold text-white">保障记录录入</h2>
        <button onClick={handleSubmit} disabled={isSaving} className="bg-indigo-600 text-white px-8 py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-500 flex items-center gap-2 disabled:opacity-50 shadow-xl">
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} 确认保存
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-8">
            <input type="text" placeholder="标题描述..." value={title} onChange={(e) => setTitle(e.target.value)} className="w-full text-2xl font-bold bg-transparent border-b border-slate-800 focus:border-indigo-500 outline-none pb-3 text-white" />
            
            <div className="space-y-4">
               <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2"><ListChecks className="w-4 h-4 text-indigo-400" /> 工作项清单 (WPS 条目化)</h3>
                  <button type="button" onClick={addItem} className="text-[10px] font-bold text-indigo-400 hover:text-white flex items-center gap-1"><Plus className="w-3 h-3" /> 增加</button>
               </div>
               <div className="space-y-3">
                  {items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-3">
                       <GripVertical className="w-4 h-4 text-slate-700" />
                       <input value={item} onChange={(e) => updateItem(idx, e.target.value)} placeholder={`工作条目 ${idx+1}...`} className="flex-1 bg-slate-950 border border-slate-800 p-3 rounded-xl text-sm text-slate-200 outline-none" />
                       <button type="button" onClick={() => removeItem(idx)} className="text-slate-700 hover:text-rose-500"><X className="w-4 h-4" /></button>
                    </div>
                  ))}
               </div>
            </div>

            <textarea rows={6} value={content} onChange={(e) => setContent(e.target.value)} placeholder="详细过程补充..." className="w-full bg-slate-950 border border-slate-800 p-6 rounded-2xl outline-none focus:border-indigo-500 text-slate-200 text-sm" />
          </div>
        </div>
        
        <div className="lg:col-span-4 space-y-6">
           <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5">
              <div className="flex justify-between items-center">
                 <h3 className="font-bold text-slate-300 text-xs flex items-center gap-2"><UploadCloud className="w-4 h-4 text-emerald-500" /> 物理附件</h3>
                 <button type="button" onClick={() => fileInputRef.current?.click()} className="text-[10px] font-bold text-indigo-400 uppercase"><Plus className="w-3 h-3" /> 添加</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                 {tempAttachments.map(att => (
                   <div key={att.id} className="bg-slate-950 border border-slate-800 rounded-xl p-2 relative group">
                      <div className="aspect-square w-full rounded-lg bg-slate-900 flex items-center justify-center overflow-hidden">
                        {att.url ? <img src={att.url} className="w-full h-full object-cover" /> : <HardDrive className="w-4 h-4 text-slate-600" />}
                      </div>
                      <button type="button" onClick={() => setTempAttachments(prev => prev.filter(a => a.id !== att.id))} className="absolute right-1 top-1 p-1 bg-rose-600 rounded-lg text-white opacity-0 group-hover:opacity-100"><Trash2 className="w-3 h-3" /></button>
                   </div>
                 ))}
              </div>
              <input type="file" ref={fileInputRef} onChange={(e) => e.target.files && processFiles(Array.from(e.target.files))} multiple className="hidden" />
           </div>
        </div>
      </div>
    </div>
  );
};

export default LogForm;

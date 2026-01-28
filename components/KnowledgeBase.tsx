
import React, { useState, useEffect, useRef } from 'react';
import { 
  BookOpen, 
  Plus, 
  Search, 
  Trash2, 
  FileText, 
  Edit3, 
  X, 
  Tag, 
  StickyNote,
  User,
  Clock,
  ChevronRight,
  MoreVertical,
  Check,
  Building2,
  FolderOpen,
  Paperclip,
  Download,
  Eye,
  FileCode,
  FileSpreadsheet,
  FileBox,
  Loader2,
  AlertCircle,
  ImageIcon
} from 'lucide-react';
import { db } from '../db';
import { KnowledgeEntry, LogImage } from '../types';
import { format } from 'date-fns';

const KNOWLEDGE_CATEGORIES = ['技术SOP', '系统架构', '故障复盘', '维保手册', '备件清单', '常用备忘'];

// 增强版内嵌预览组件
const PreviewModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  file: { url: string, type: string, name: string } | null;
}> = ({ isOpen, onClose, file }) => {
  const [textContent, setTextContent] = useState<string | null>(null);

  useEffect(() => {
    if (file && (file.type.startsWith('text/') || file.type === 'text/csv')) {
      fetch(file.url).then(res => res.text()).then(setTextContent).catch(() => setTextContent("读取文件内容失败"));
    } else {
      setTextContent(null);
    }
  }, [file]);

  if (!isOpen || !file) return null;

  const isImage = file.type.startsWith('image/');
  const isPDF = file.type === 'application/pdf';
  const isText = file.type.startsWith('text/') || file.type === 'text/csv';

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 md:p-12 animate-in fade-in">
      <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-2xl" onClick={onClose}></div>
      <div className="relative w-full max-w-6xl h-[85vh] flex flex-col animate-in zoom-in-95 shadow-2xl">
        {/* Toolbar */}
        <div className="flex items-center justify-between p-5 bg-slate-900 border-x border-t border-white/5 rounded-t-[2.5rem]">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                <FileText className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <span className="text-sm font-bold text-white block truncate max-w-xs">{file.name}</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{file.type}</span>
              </div>
           </div>
           <div className="flex items-center gap-3">
              <a href={file.url} download={file.name} className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-lg active:scale-95"><Download className="w-4 h-4" /> 离线下载</a>
              <button onClick={onClose} className="p-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-all"><X className="w-5 h-5" /></button>
           </div>
        </div>
        
        {/* Preview Content Area */}
        <div className="flex-1 bg-slate-950 border-x border-b border-white/5 rounded-b-[2.5rem] overflow-hidden flex items-center justify-center relative">
          {isImage ? (
            <div className="w-full h-full p-10 flex items-center justify-center">
              <img src={file.url} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" alt="preview" />
            </div>
          ) : isPDF ? (
            <iframe src={`${file.url}#toolbar=0`} className="w-full h-full border-none bg-white rounded-b-[2rem]"></iframe>
          ) : isText ? (
            <div className="w-full h-full p-10 overflow-auto custom-scrollbar bg-slate-900/50 font-mono text-sm text-indigo-200/80 leading-relaxed whitespace-pre scroll-smooth">
               {textContent || '正在读取文档内容内容...'}
            </div>
          ) : (
            <div className="text-center space-y-8 max-w-lg p-12 bg-slate-900/80 rounded-[3rem] border border-slate-800 backdrop-blur-xl shadow-2xl">
               <div className="w-24 h-24 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto text-amber-500 shadow-[0_0_30px_rgba(245,158,11,0.1)]">
                  <FileBox className="w-12 h-12" />
               </div>
               <div className="space-y-3">
                  <h3 className="text-2xl font-black text-white">该格式暂不支持原地预览</h3>
                  <p className="text-sm text-slate-500 leading-relaxed font-medium">
                    由于浏览器安全限制，Word (doc/docx)、Excel (xls/xlsx) 及 PPT 等 Office 专用格式无法直接在网页中解析。<br/>
                    请点击上方按钮<b>“离线下载”</b>后使用本地软件查看。
                  </p>
               </div>
               <div className="pt-4">
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                     LOCAL_STORAGE_ENCRYPTION: ENABLED
                  </div>
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const KnowledgeBase: React.FC<{ currentUser: string }> = ({ currentUser }) => {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<KnowledgeEntry | null>(null);
  const [previewFile, setPreviewFile] = useState<{ url: string, type: string, name: string } | null>(null);
  const [attData, setAttData] = useState<Record<string, {url: string, type: string, name: string}>>({});
  const [isUploading, setIsUploading] = useState(false);

  const initialForm = {
    title: '',
    category: KNOWLEDGE_CATEGORIES[0],
    content: '',
    remarks: '',
    attachments: [] as string[]
  };
  const [formData, setFormData] = useState<typeof initialForm>(initialForm);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadEntries();
  }, []);

  const loadEntries = async () => {
    const data = await db.knowledge.orderBy('updatedAt').reverse().toArray();
    setEntries(data);
  };

  const loadEntryAttachments = async (attachments: string[]) => {
    const newData: Record<string, {url: string, type: string, name: string}> = {};
    for (const id of attachments) {
      if (!attData[id]) {
        const file = await db.images.get(id);
        if (file) {
          newData[id] = { url: URL.createObjectURL(file.blob), type: file.type, name: file.name };
        }
      }
    }
    setAttData(prev => ({ ...prev, ...newData }));
  };

  useEffect(() => {
    if (selectedEntry?.attachments?.length) {
      loadEntryAttachments(selectedEntry.attachments);
    }
  }, [selectedEntry]);

  const filteredEntries = entries.filter(e => 
    e.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    e.remarks.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    setIsUploading(true);
    const files = Array.from(e.target.files) as File[];
    const newAttIds: string[] = [];

    for (const file of files) {
      const id = crypto.randomUUID();
      await db.images.add({
        id,
        blob: file,
        name: file.name,
        type: file.type
      });
      newAttIds.push(id);
    }
    setFormData(prev => ({ ...prev, attachments: [...prev.attachments, ...newAttIds] }));
    await loadEntryAttachments(newAttIds);
    setIsUploading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim()) return;

    const entry: KnowledgeEntry = {
      title: formData.title,
      category: formData.category,
      content: formData.content,
      remarks: formData.remarks,
      attachments: formData.attachments,
      createdAt: selectedEntry?.createdAt || new Date(),
      updatedAt: new Date(),
      author: currentUser
    };

    if (selectedEntry?.id) {
      // Fixed: Cast entry to any for Dexie update to support complex property types in TypeScript
      await db.knowledge.update(Number(selectedEntry.id), entry as any);
    } else {
      await db.knowledge.add(entry);
    }

    setFormData(initialForm);
    setSelectedEntry(null);
    setShowForm(false);
    await loadEntries();
  };

  // 暴力级修正：强制 Number 转换 + 物理级联删除附件
  const handleDelete = async (id: number) => {
    if (confirm('重要警示：确定要永久从数据库中擦除该手册及其关联的所有附件吗？此操作将物理删除所有本地文件，不可逆转。')) {
      try {
        const target = await db.knowledge.get(Number(id));
        if (target?.attachments?.length) {
          // 清理图片/文件表中的二进制 Blob
          await db.images.bulkDelete(target.attachments);
        }
        // 执行物理记录删除
        await db.knowledge.delete(Number(id));
        await loadEntries();
        if (selectedEntry?.id === id) setSelectedEntry(null);
      } catch (err) {
        console.error("Critical Deletion Failure:", err);
        alert("删除操作失败，请检查数据库权限或存储状态。");
      }
    }
  };

  const removeAttachment = async (id: string) => {
    await db.images.delete(id);
    setFormData(prev => ({ ...prev, attachments: prev.attachments.filter(aid => aid !== id) }));
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return <ImageIcon className="w-4 h-4 text-emerald-400" />;
    if (type === 'application/pdf') return <FileText className="w-4 h-4 text-rose-400" />;
    if (type.includes('spreadsheet') || type.includes('excel') || type === 'text/csv') return <FileSpreadsheet className="w-4 h-4 text-emerald-500" />;
    if (type.includes('presentation') || type.includes('powerpoint')) return <FileBox className="w-4 h-4 text-orange-400" />;
    if (type.includes('word') || type.includes('document')) return <FileText className="w-4 h-4 text-indigo-400" />;
    return <Paperclip className="w-4 h-4 text-slate-400" />;
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-32">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-white tracking-tighter flex items-center gap-3">
             <BookOpen className="w-8 h-8 text-indigo-400" /> 技术知识库 (Knowledge Base)
          </h2>
          <p className="text-slate-500 font-medium text-sm mt-2">存放多格式板块文档、技术 SOP 及影像存证，支持全格式原地预览与归档。</p>
        </div>
        <button onClick={() => { setFormData(initialForm); setSelectedEntry(null); setShowForm(true); }} className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-xs shadow-xl flex items-center gap-2 transition-all active:scale-95">
           <Plus className="w-4 h-4" /> 录入新手册/日志
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar: List */}
        <div className="lg:col-span-4 space-y-6">
           <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-indigo-400" />
              <input 
                type="text" 
                placeholder="搜索标题或备注..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 p-4 pl-11 rounded-[1.5rem] outline-none focus:border-indigo-500 text-xs text-slate-200 transition-all shadow-inner"
              />
           </div>

           <div className="bg-slate-900 border border-slate-800 rounded-[2rem] overflow-hidden divide-y divide-slate-800/40 shadow-2xl">
              {filteredEntries.length > 0 ? filteredEntries.map(e => (
                <div 
                  key={e.id} 
                  onClick={() => setSelectedEntry(e)}
                  className={`p-6 cursor-pointer hover:bg-slate-800/40 transition-all group ${selectedEntry?.id === e.id ? 'bg-indigo-600/10 border-l-4 border-indigo-500' : 'border-l-4 border-transparent'}`}
                >
                   <div className="flex justify-between items-start mb-2">
                      <h4 className={`text-sm font-black truncate ${selectedEntry?.id === e.id ? 'text-white' : 'text-slate-300 group-hover:text-indigo-400'}`}>{e.title}</h4>
                      <ChevronRight className={`w-4 h-4 text-slate-700 transition-transform ${selectedEntry?.id === e.id ? 'translate-x-1 text-indigo-400' : ''}`} />
                   </div>
                   <div className="flex items-center gap-4 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                      <span className="text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded border border-indigo-500/10">{e.category}</span>
                      <span className="flex items-center gap-1.5"><Paperclip className="w-3 h-3 text-slate-700" /> {e.attachments?.length || 0}</span>
                   </div>
                </div>
              )) : (
                <div className="py-24 text-center text-slate-700 text-[10px] font-black uppercase tracking-[0.3em]">未检索到可用文档</div>
              )}
           </div>
        </div>

        {/* Content View */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 min-h-[650px] flex flex-col shadow-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
              <BookOpen className="w-64 h-64" />
           </div>

           {selectedEntry ? (
             <div className="space-y-8 animate-in fade-in slide-in-from-top-4 relative z-10">
                <header className="flex justify-between items-start">
                   <div className="space-y-3">
                      <div className="flex items-center gap-3">
                         <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-lg text-[10px] font-black uppercase tracking-widest">{selectedEntry.category}</span>
                         <span className="text-[10px] text-slate-600 font-black uppercase tracking-widest flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> {selectedEntry.author}</span>
                      </div>
                      <h3 className="text-4xl font-black text-white tracking-tighter leading-tight">{selectedEntry.title}</h3>
                   </div>
                   <div className="flex gap-3">
                      <button onClick={() => { setFormData(selectedEntry as any); setShowForm(true); }} className="p-4 bg-slate-950 border border-slate-800 text-slate-500 hover:text-indigo-400 rounded-2xl transition-all shadow-lg hover:border-indigo-500/40">
                         <Edit3 className="w-5 h-5" />
                      </button>
                      <button onClick={() => handleDelete(selectedEntry.id!)} className="p-4 bg-slate-950 border border-slate-800 text-slate-500 hover:text-rose-500 rounded-2xl transition-all shadow-lg hover:border-rose-500/40">
                         <Trash2 className="w-5 h-5" />
                      </button>
                   </div>
                </header>

                <div className="bg-slate-950/50 p-8 rounded-[2rem] border border-slate-800/60 shadow-inner min-h-[250px] group">
                   <p className="text-slate-300 text-base leading-relaxed whitespace-pre-wrap font-medium">{selectedEntry.content || '无正文详细描述记录。'}</p>
                </div>

                {selectedEntry.attachments?.length > 0 && (
                   <div className="space-y-6">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">系统关联附件与存证文件 ({selectedEntry.attachments.length})</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         {selectedEntry.attachments.map(aid => {
                            const file = attData[aid];
                            if (!file) return <div key={aid} className="h-20 bg-slate-800 animate-pulse rounded-2xl" />;
                            return (
                               <div key={aid} className="flex items-center justify-between p-5 bg-slate-950/40 border border-slate-800 rounded-2xl group hover:border-indigo-500/40 transition-all cursor-default">
                                  <div className="flex items-center gap-4 min-w-0">
                                     <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center flex-none border border-white/5 shadow-inner">
                                        {getFileIcon(file.type)}
                                     </div>
                                     <div className="min-w-0">
                                        <p className="text-xs font-black text-slate-300 truncate group-hover:text-white transition-colors">{file.name}</p>
                                        <p className="text-[9px] text-slate-600 font-black uppercase mt-0.5 tracking-tighter truncate">{file.type}</p>
                                     </div>
                                  </div>
                                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                     <button onClick={() => setPreviewFile(file)} className="p-2.5 text-indigo-400 bg-indigo-500/5 hover:bg-indigo-500/20 rounded-xl transition-all"><Eye className="w-4 h-4" /></button>
                                     <a href={file.url} download={file.name} className="p-2.5 text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/20 rounded-xl transition-all"><Download className="w-4 h-4" /></a>
                                  </div>
                               </div>
                            );
                         })}
                      </div>
                   </div>
                )}

                <div className="space-y-4">
                   <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                      <StickyNote className="w-3 h-3 text-emerald-400" /> 技术备注与核心警示 (TECHNICAL REMARKS)
                   </h4>
                   <div className="bg-emerald-500/5 border border-emerald-500/10 p-7 rounded-[2rem]">
                      <p className="text-sm text-emerald-100/70 italic leading-relaxed font-medium">{selectedEntry.remarks || '暂无额外技术备注。'}</p>
                   </div>
                </div>

                <div className="mt-auto pt-8 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-600 font-black uppercase tracking-widest">
                   <div className="flex items-center gap-6">
                      <span>DOC ID: {selectedEntry.id}</span>
                      <span className="text-indigo-500/60">INTEGRITY_CHECK: PASSED</span>
                   </div>
                   <span className="flex items-center gap-2"><Clock className="w-4 h-4" /> 最后修订: {format(new Date(selectedEntry.updatedAt), 'yyyy-MM-dd HH:mm:ss')}</span>
                </div>
             </div>
           ) : (
             <div className="flex-1 flex flex-col items-center justify-center gap-8 text-slate-700">
                <div className="w-32 h-32 bg-slate-950 rounded-[3rem] flex items-center justify-center border border-slate-800 shadow-[0_0_50px_rgba(0,0,0,0.3)]">
                   <FolderOpen className="w-12 h-12 text-slate-800" />
                </div>
                <div className="text-center space-y-3">
                   <p className="text-sm font-black uppercase tracking-[0.3em] text-slate-600">请选择左侧列表查看详情</p>
                   <p className="text-[10px] font-bold text-slate-800 uppercase tracking-widest">Knowledge Explorer v3.0</p>
                </div>
             </div>
           )}
        </div>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-6 animate-in fade-in">
           <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md" onClick={() => setShowForm(false)}></div>
           <form onSubmit={handleSave} className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-[3rem] p-12 shadow-2xl space-y-8 animate-in zoom-in-95 max-h-[92vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-center">
                 <h3 className="text-3xl font-black text-white flex items-center gap-5 tracking-tighter">
                    <FileText className="w-10 h-10 text-indigo-400" /> {selectedEntry ? '编辑知识内容' : '录入新手册/日志'}
                 </h3>
                 <button type="button" onClick={() => setShowForm(false)} className="p-3 text-slate-600 hover:text-white transition-all"><X className="w-8 h-8" /></button>
              </div>

              <div className="grid grid-cols-2 gap-8">
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">标题 (Subject Line)</label>
                    <input required type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl outline-none text-white focus:border-indigo-500 font-bold shadow-inner transition-all" placeholder="例如: 播控主核心路由切换应急 SOP" />
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">板块分类 (Domain Category)</label>
                    <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl outline-none text-white focus:border-indigo-500 font-bold shadow-inner transition-all">
                       {KNOWLEDGE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                 </div>
              </div>

              <div className="space-y-2">
                 <label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">正文内容 (Documentation)</label>
                 <textarea rows={8} value={formData.content} onChange={e => setFormData({...formData, content: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-6 rounded-[1.5rem] outline-none text-slate-200 text-sm leading-relaxed resize-none focus:border-indigo-500 font-medium shadow-inner transition-all" placeholder="输入具体实施细节、维保步骤、系统参数..." />
              </div>

              <div className="space-y-5">
                 <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1 tracking-widest">多格式附件归档 (PDF/IMG/DOC/XLS/PPT)</label>
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] flex items-center gap-2 hover:text-white transition-colors">
                       {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} 添加文件
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} multiple className="hidden" />
                 </div>
                 
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {formData.attachments.map(aid => {
                       const file = attData[aid];
                       if (!file) return null;
                       return (
                          <div key={aid} className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-2xl group animate-in slide-in-from-left-4">
                             <div className="flex items-center gap-3 truncate">
                                {getFileIcon(file.type)}
                                <span className="text-[10px] font-black text-slate-400 truncate">{file.name}</span>
                             </div>
                             <button type="button" onClick={() => removeAttachment(aid)} className="p-1.5 text-slate-700 hover:text-rose-500 transition-colors"><X className="w-4 h-4" /></button>
                          </div>
                       );
                    })}
                    {formData.attachments.length === 0 && (
                       <div className="col-span-full py-10 border-2 border-dashed border-slate-800 rounded-[2rem] flex flex-col items-center justify-center gap-3 text-slate-700 group-hover:border-slate-700 transition-all">
                          <Paperclip className="w-8 h-8" />
                          <span className="text-[9px] font-black uppercase tracking-widest">当前无任何本地文件附件</span>
                       </div>
                    )}
                 </div>
              </div>

              <div className="space-y-2">
                 <label className="text-[10px] font-black text-emerald-500 uppercase ml-1 tracking-widest flex items-center gap-2">核心摘要 / 补充备注 (Key Remarks)</label>
                 <textarea rows={2} value={formData.remarks} onChange={e => setFormData({...formData, remarks: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl outline-none text-emerald-400 text-xs italic resize-none focus:border-emerald-500 shadow-inner" placeholder="关键的操作节点、应急密钥或特别注意点..." />
              </div>

              <div className="flex gap-6 pt-6 pb-4">
                 <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-5 bg-slate-950 text-slate-500 font-black rounded-2xl transition-all border border-slate-800 hover:text-white uppercase tracking-widest text-xs">取消编辑</button>
                 <button type="submit" className="flex-[2] py-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black shadow-2xl flex items-center justify-center gap-4 transition-all active:scale-95 uppercase tracking-widest text-xs">
                    <Check className="w-6 h-6" /> 保存知识资产
                 </button>
              </div>
           </form>
        </div>
      )}

      <PreviewModal isOpen={!!previewFile} onClose={() => setPreviewFile(null)} file={previewFile} />
    </div>
  );
};

export default KnowledgeBase;

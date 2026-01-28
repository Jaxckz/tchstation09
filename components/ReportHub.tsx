
import React, { useState, useEffect } from 'react';
import { 
  ClipboardList, 
  Plus, 
  FileText, 
  Users, 
  ChevronRight, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  Download, 
  Sparkles,
  Loader2,
  X,
  UploadCloud,
  FileDown,
  LayoutGrid,
  Check,
  Send,
  MessageSquare
} from 'lucide-react';
import { db } from '../db';
import { ReportTask, ReportSegment, UserAccount } from '../types';
import { format } from 'date-fns';
import { GoogleGenAI } from "@google/genai";

const ReportHub: React.FC<{ currentUser: string }> = ({ currentUser }) => {
  const [tasks, setTasks] = useState<ReportTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<ReportTask | null>(null);
  const [segments, setSegments] = useState<ReportSegment[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  
  // New Task form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMonth, setNewTaskMonth] = useState(format(new Date(), 'yyyy-MM'));
  
  // Segment Submission form
  const [showSegmentForm, setShowSegmentForm] = useState(false);
  const [segmentName, setSegmentName] = useState('');
  const [segmentContent, setSegmentContent] = useState('');

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    if (selectedTask) loadSegments(selectedTask.id!);
  }, [selectedTask]);

  const loadTasks = async () => {
    const data = await db.reportTasks.orderBy('createdAt').reverse().toArray();
    setTasks(data);
  };

  const loadSegments = async (taskId: number) => {
    const data = await db.reportSegments.where('taskId').equals(taskId).toArray();
    setSegments(data);
  };

  const createReportTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    
    await db.reportTasks.add({
      title: newTaskTitle,
      month: newTaskMonth,
      status: 'draft',
      createdAt: new Date(),
      createdBy: currentUser
    });
    
    setNewTaskTitle('');
    setShowCreateModal(false);
    loadTasks();
  };

  const submitSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !segmentName.trim() || !segmentContent.trim()) return;

    await db.reportSegments.add({
      taskId: selectedTask.id!,
      segmentName: segmentName.trim(),
      content: segmentContent.trim(),
      author: currentUser,
      updatedAt: new Date(),
      attachments: []
    });

    setSegmentName('');
    setSegmentContent('');
    setShowSegmentForm(false);
    loadSegments(selectedTask.id!);
  };

  const deleteSegment = async (id: number) => {
    if (confirm('确定删除此板块提交吗？')) {
      await db.reportSegments.delete(id);
      loadSegments(selectedTask!.id!);
    }
  };

  const handleExportMerge = async () => {
    if (segments.length === 0) return;
    setIsMerging(true);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `你是一个资深的广电系统技术总监。以下是同事们提交的本月各板块工作总结，请将它们整合、润色，生成一份结构严谨、语言专业的月度技术部运行保障综合报告。
      要求：
      1. 保持技术严谨性。
      2. 逻辑顺滑，板块之间要有过渡。
      3. 重点突出成绩和隐患。
      内容如下：
      ${segments.map(s => `【板块：${s.segmentName} | 提交人：${s.author}】：\n${s.content}`).join('\n\n')}`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt
      });

      const mergedText = response.text || "AI 整合失败";
      
      // Generate Word content (HTML style for simplicity and compatibility)
      const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'></head><body>";
      const footer = "</body></html>";
      const reportHtml = `
        <div style="font-family: SimSun; padding: 40px;">
          <h1 style="text-align: center;">${selectedTask?.title}</h1>
          <p style="text-align: right;">编制月份：${selectedTask?.month}</p>
          <hr/>
          <div style="font-size: 14px; line-height: 1.8;">
            ${mergedText.replace(/\n/g, '<br/>')}
          </div>
          <p style="margin-top: 50px; text-align: right;">技术部 自动汇总</p>
          <p style="text-align: right;">生成日期：${format(new Date(), 'yyyy-MM-dd')}</p>
        </div>
      `;

      const blob = new Blob(['\ufeff', header + reportHtml + footer], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${selectedTask?.title}_AI整合报告.doc`;
      link.click();
      
      alert('AI 协同报告已成功整合并导出！');
    } catch (err) {
      console.error(err);
      alert('整合失败，请检查网络');
    } finally {
      setIsMerging(false);
    }
  };

  const deleteReportTask = async (id: number) => {
     if (confirm('重要警告：删除月报任务将物理擦除所有同事已上传的板块数据。确认操作？')) {
        await db.reportSegments.where('taskId').equals(id).delete();
        await db.reportTasks.delete(id);
        setSelectedTask(null);
        loadTasks();
     }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 animate-in fade-in duration-500 pb-32">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-indigo-400 font-bold text-[10px] uppercase tracking-widest">
            <ClipboardList className="w-3.5 h-3.5" /> Collaborative Report Platform v1.0
          </div>
          <h2 className="text-3xl font-bold text-white tracking-tight">协同月报工作台</h2>
          <p className="text-slate-500 font-medium text-sm">多人在线协同撰写板块，由 AI 自动完成全量数据的逻辑整合与润色。</p>
        </div>
        <button 
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-sm shadow-xl shadow-indigo-900/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" /> 发起新报表任务
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar: Tasks List */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-2xl">
           <div className="p-6 border-b border-slate-800 bg-slate-800/10">
              <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                 <LayoutGrid className="w-3.5 h-3.5" /> 报表任务队列
              </h3>
           </div>
           <div className="divide-y divide-slate-800/40">
              {tasks.length > 0 ? tasks.map(task => (
                 <div 
                  key={task.id} 
                  onClick={() => setSelectedTask(task)}
                  className={`p-6 cursor-pointer hover:bg-slate-800/40 transition-all group ${selectedTask?.id === task.id ? 'bg-indigo-600/10 border-l-4 border-indigo-500' : 'border-l-4 border-transparent'}`}
                 >
                    <div className="flex justify-between items-start mb-2">
                       <h4 className={`text-sm font-bold ${selectedTask?.id === task.id ? 'text-white' : 'text-slate-300'}`}>{task.title}</h4>
                       <span className="text-[10px] font-black text-slate-600">{task.month}</span>
                    </div>
                    <div className="flex items-center gap-3">
                       <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border ${task.status === 'completed' ? 'border-emerald-500/20 text-emerald-500 bg-emerald-500/5' : 'border-amber-500/20 text-amber-500 bg-amber-500/5'}`}>
                          {task.status === 'completed' ? '已归档' : '征集中'}
                       </span>
                       <span className="text-[9px] text-slate-500 flex items-center gap-1"><Users className="w-3 h-3" /> By: {task.createdBy}</span>
                    </div>
                 </div>
              )) : (
                <div className="py-20 text-center opacity-30 text-[10px] font-black uppercase tracking-widest">暂无活跃任务</div>
              )}
           </div>
        </div>

        {/* Content View */}
        <div className="lg:col-span-8 space-y-6">
           {selectedTask ? (
             <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden">
                   <div className="absolute top-0 right-0 p-8 opacity-5"><ClipboardList className="w-40 h-40" /></div>
                   <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="space-y-3">
                         <div className="flex items-center gap-3">
                            <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-lg text-[10px] font-black uppercase tracking-widest">{selectedTask.month}</span>
                            <span className="text-[10px] text-slate-500 font-bold uppercase flex items-center gap-1"><Clock className="w-3 h-3" /> 开启时间: {format(selectedTask.createdAt, 'yyyy-MM-dd')}</span>
                         </div>
                         <h3 className="text-2xl font-black text-white">{selectedTask.title}</h3>
                      </div>
                      <div className="flex flex-wrap gap-3">
                         <button 
                            onClick={handleExportMerge} 
                            disabled={segments.length === 0 || isMerging}
                            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-lg flex items-center gap-2 transition-all active:scale-95"
                         >
                            {isMerging ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                            AI 整合导出
                         </button>
                         <button 
                           onClick={() => deleteReportTask(selectedTask.id!)}
                           className="p-3 bg-slate-950 border border-slate-800 text-slate-500 hover:text-rose-500 rounded-xl transition-all"
                         >
                            <Trash2 className="w-4 h-4" />
                         </button>
                      </div>
                   </div>
                </div>

                <div className="flex items-center justify-between px-2">
                   <h4 className="text-[10px] font-black text-slate-600 uppercase tracking-[0.2em] flex items-center gap-2">
                      <Users className="w-3.5 h-3.5" /> 板块协作详情 ({segments.length})
                   </h4>
                   <button 
                    onClick={() => setShowSegmentForm(true)}
                    className="text-[10px] font-bold text-indigo-400 hover:text-white uppercase tracking-widest transition-colors flex items-center gap-1.5"
                   >
                      <Plus className="w-3.5 h-3.5" /> 提交我负责的板块
                   </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   {segments.length > 0 ? segments.map(seg => (
                      <div key={seg.id} className="bg-slate-900/50 border border-slate-800 rounded-3xl p-6 space-y-4 hover:border-slate-700 transition-all relative group">
                         <div className="flex justify-between items-start">
                            <div className="space-y-1">
                               <span className="text-[8px] font-black text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 uppercase">{seg.segmentName}</span>
                               <h5 className="text-sm font-bold text-white mt-1">提交人: {seg.author}</h5>
                            </div>
                            <button 
                              onClick={() => deleteSegment(seg.id!)}
                              className="p-2 text-slate-700 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"
                            >
                               <Trash2 className="w-3.5 h-3.5" />
                            </button>
                         </div>
                         <p className="text-xs text-slate-400 leading-relaxed line-clamp-4 italic">"{seg.content}"</p>
                         <div className="pt-2 border-t border-slate-800/40 flex items-center justify-between text-[9px] font-bold text-slate-600">
                            <span>最后更新: {format(seg.updatedAt, 'MM-dd HH:mm')}</span>
                            <div className="flex items-center gap-1 text-emerald-500"><CheckCircle2 className="w-3 h-3" /> READY</div>
                         </div>
                      </div>
                   )) : (
                     <div className="col-span-full py-20 text-center bg-slate-900/20 rounded-3xl border border-dashed border-slate-800/60 flex flex-col items-center gap-4">
                        <MessageSquare className="w-10 h-10 text-slate-800" />
                        <p className="text-slate-600 font-bold text-xs uppercase tracking-widest">等待同事们提交板块内容...</p>
                     </div>
                   )}
                </div>
             </div>
           ) : (
             <div className="h-full flex flex-col items-center justify-center py-40 text-slate-800 border-2 border-dashed border-slate-900 rounded-[3rem]">
                <FileText className="w-16 h-16 opacity-10 mb-4" />
                <p className="text-sm font-black uppercase tracking-[0.3em]">请从左侧选择一个报表任务</p>
             </div>
           )}
        </div>
      </div>

      {/* Create Task Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-6 animate-in fade-in">
           <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md" onClick={() => setShowCreateModal(false)}></div>
           <form onSubmit={createReportTask} className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl space-y-6 animate-in zoom-in-95">
              <div className="text-center">
                 <h3 className="text-xl font-bold text-white">发起协同报表任务</h3>
                 <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Initiate Collaboration Hub</p>
              </div>
              <div className="space-y-4">
                 <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">任务标题 (e.g. 5月全台技术巡检报告)</label>
                    <input autoFocus required type="text" value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl outline-none text-white font-bold" placeholder="请输入标题..." />
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">对应业务月份</label>
                    <input required type="month" value={newTaskMonth} onChange={e => setNewTaskMonth(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl outline-none text-white font-bold" />
                 </div>
              </div>
              <button type="submit" className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-sm shadow-xl active:scale-95 transition-all">立即发布协作任务</button>
           </form>
        </div>
      )}

      {/* Submit Segment Modal */}
      {showSegmentForm && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-6 animate-in fade-in">
           <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md" onClick={() => setShowSegmentForm(false)}></div>
           <form onSubmit={submitSegment} className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl space-y-6 animate-in zoom-in-95">
              <div className="flex justify-between items-center">
                 <div>
                    <h3 className="text-xl font-bold text-white">提交负责板块内容</h3>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Segment Data Contribution</p>
                 </div>
                 <button type="button" onClick={() => setShowSegmentForm(false)} className="p-2 text-slate-600 hover:text-white"><X className="w-6 h-6" /></button>
              </div>
              <div className="space-y-4">
                 <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">负责板块名称 (例如: 电力维护、信号复核)</label>
                    <input autoFocus required type="text" value={segmentName} onChange={e => setSegmentName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl outline-none text-indigo-400 font-bold" placeholder="输入板块名..." />
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">板块总结正文 (AI 将根据此内容进行整合)</label>
                    <textarea rows={10} required value={segmentContent} onChange={e => setSegmentContent(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-6 rounded-2xl outline-none text-slate-200 text-sm leading-relaxed resize-none focus:border-indigo-500" placeholder="请详细描述该板块的工作完成情况、遇到的问题及解决结果..." />
                 </div>
              </div>
              <button type="submit" className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-sm shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2">
                 <Send className="w-4 h-4" /> 提交内容至工作台
              </button>
           </form>
        </div>
      )}
    </div>
  );
};

export default ReportHub;

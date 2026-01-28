
import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Circle, 
  Clock, 
  Trash2,
  CheckSquare,
  Square,
  X,
  ArrowUpDown,
  Building2,
  User,
  CheckCircle2,
  ListTodo,
  Calendar,
  AlertCircle,
  MapPin
} from 'lucide-react';
import { db } from '../db';
import { TodoEntry, TodoStatus, TodoPriority, OfficeArea, OFFICE_AREAS } from '../types';
import { format, isPast } from 'date-fns';

interface TodoCenterProps {
  globalOfficeArea?: OfficeArea;
  currentUser: string;
}

const TodoCenter: React.FC<TodoCenterProps> = ({ globalOfficeArea, currentUser }) => {
  const [todos, setTodos] = useState<TodoEntry[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newPriority, setNewPriority] = useState<TodoPriority>('medium');
  const [newOfficeArea, setNewOfficeArea] = useState<string>(OFFICE_AREAS[0]);
  const [filterStatus, setFilterStatus] = useState<TodoStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'time' | 'priority'>('time');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    loadTodos();
    setSelectedIds(new Set());
  }, [filterStatus, sortBy, globalOfficeArea]);

  useEffect(() => {
    if (globalOfficeArea && globalOfficeArea !== ('全局概览' as any)) {
      setNewOfficeArea(globalOfficeArea);
    } else {
      setNewOfficeArea(OFFICE_AREAS[0]);
    }
  }, [globalOfficeArea]);

  const loadTodos = async () => {
    try {
      let collection = db.todos.orderBy('createdAt').reverse();
      let data = await collection.toArray();
      
      if (filterStatus !== 'all') data = data.filter(t => t.status === filterStatus);
      if (globalOfficeArea && globalOfficeArea !== ('全局概览' as any)) {
        data = data.filter(t => t.officeArea === globalOfficeArea);
      }

      const priorityWeight = { high: 3, medium: 2, low: 1 };
      const sortedData = [...data].sort((a, b) => {
        if (sortBy === 'priority') {
          const weightA = priorityWeight[a.priority as keyof typeof priorityWeight] || 0;
          const weightB = priorityWeight[b.priority as keyof typeof priorityWeight] || 0;
          if (weightA !== weightB) return weightB - weightA;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      setTodos(sortedData);
    } catch (err) {
      console.error("Failed to load todos:", err);
    }
  };

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const todo: TodoEntry = {
      title: newTitle,
      description: newDesc,
      status: 'pending',
      priority: newPriority,
      officeArea: newOfficeArea,
      dueDate: newDueDate ? new Date(newDueDate) : undefined,
      createdAt: new Date(),
      author: currentUser
    };

    try {
      await db.todos.add(todo);
      setNewTitle('');
      setNewDesc('');
      setNewDueDate('');
      setShowAddForm(false);
      await loadTodos();
    } catch (err) {
      console.error("Failed to add todo:", err);
      alert("添加失败，请重试。");
    }
  };

  const updateStatus = async (id: number, status: TodoStatus) => {
    await db.todos.update(Number(id), { status, completedAt: status === 'completed' ? new Date() : undefined });
    await loadTodos();
  };

  const deleteTodo = async (id: number) => {
    if (confirm('确定删除此事项吗？此操作无法撤销。')) {
      try {
        await db.todos.delete(Number(id));
        await loadTodos();
      } catch (err) {
        console.error("Delete failed:", err);
        alert("删除失败，请检查数据库。");
      }
    }
  };

  const toggleSelect = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === todos.length && todos.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(todos.map(t => Number(t.id!))));
    }
  };

  const bulkUpdateStatus = async (status: TodoStatus) => {
    const ids = Array.from(selectedIds).map(id => Number(id));
    await db.todos.where('id').anyOf(ids).modify({ status, completedAt: status === 'completed' ? new Date() : undefined });
    setSelectedIds(new Set());
    await loadTodos();
  };

  const bulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (confirm(`确定要永久删除这 ${selectedIds.size} 个事项吗？`)) {
      try {
        const ids = Array.from(selectedIds).map(id => Number(id));
        await db.todos.bulkDelete(ids);
        setSelectedIds(new Set());
        await loadTodos();
      } catch (err) {
        console.error("Bulk delete failed:", err);
        alert("批量删除失败。");
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 pb-32">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
             <Building2 className="w-3.5 h-3.5 text-indigo-400" />
             <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{globalOfficeArea || '全域'} 任务清单</span>
          </div>
          <h2 className="text-3xl font-bold text-white tracking-tight">事项中心</h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
             {(['all', 'pending', 'processing', 'completed'] as const).map(s => (
               <button key={s} onClick={() => setFilterStatus(s)} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterStatus === s ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
                 {s === 'all' ? '全部' : s === 'pending' ? '待处理' : s === 'processing' ? '处理中' : '已完成'}
               </button>
             ))}
          </div>
          <button onClick={() => setSortBy(sortBy === 'time' ? 'priority' : 'time')} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${sortBy === 'priority' ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400' : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'}`}><ArrowUpDown className="w-3.5 h-3.5" />{sortBy === 'time' ? '按时间' : '按优先级'}</button>
          <button onClick={() => setShowAddForm(true)} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm shadow-lg transition-all active:scale-95"><Plus className="w-4 h-4" /> 新增事项</button>
        </div>
      </header>

      {todos.length > 0 && (
        <div className="flex items-center justify-between px-2">
          <button onClick={toggleSelectAll} className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase hover:text-indigo-400 transition-colors">
            {selectedIds.size === todos.length && todos.length > 0 ? <CheckSquare className="w-4 h-4 text-indigo-500" /> : <Square className="w-4 h-4" />}
            {selectedIds.size === todos.length ? '取消全选' : '全选'}
          </button>
          {selectedIds.size > 0 && <span className="text-[10px] font-bold text-indigo-400 uppercase">已选择 {selectedIds.size} 项</span>}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {todos.length > 0 ? todos.map(todo => (
          <div key={todo.id} onClick={() => toggleSelect(Number(todo.id!))} className={`group bg-slate-900/50 border rounded-2xl p-5 flex items-start gap-4 transition-all hover:bg-slate-900 cursor-pointer ${todo.status === 'completed' ? 'border-emerald-500/20 opacity-60' : 'border-slate-800/60'} ${selectedIds.has(Number(todo.id!)) ? 'border-indigo-500/50 bg-indigo-500/5' : ''}`}>
            <div className={`mt-1 w-5 h-5 rounded border flex items-center justify-center transition-all ${selectedIds.has(Number(todo.id!)) ? 'bg-indigo-600 border-indigo-500' : 'bg-slate-950 border-slate-800'}`}>
              {selectedIds.has(Number(todo.id!)) && <CheckSquare className="w-3 h-3 text-white" />}
            </div>
            <button onClick={(e) => { e.stopPropagation(); updateStatus(Number(todo.id!), todo.status === 'completed' ? 'pending' : 'completed'); }} className="mt-1">
              {todo.status === 'completed' ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : todo.status === 'processing' ? <Clock className="w-5 h-5 text-amber-500 animate-pulse" /> : <Circle className="w-5 h-5 text-slate-500" />}
            </button>
            <div className="flex-1 space-y-2">
              <h4 className={`font-bold text-base ${todo.status === 'completed' ? 'line-through text-slate-600' : 'text-slate-100'}`}>{todo.title}</h4>
              {todo.description && <p className="text-sm text-slate-500 font-medium leading-relaxed">{todo.description}</p>}
              <div className="flex items-center gap-4 text-[9px] font-bold text-slate-600 uppercase">
                <span className={`px-2 py-0.5 rounded border ${todo.priority === 'high' ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : todo.priority === 'medium' ? 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20' : 'bg-slate-500/10 text-slate-500 border-slate-500/20'}`}>{todo.priority}</span>
                <span className="flex items-center gap-1"><User className="w-3 h-3" /> {todo.author}</span>
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-emerald-500" /> {todo.officeArea}</span>
                {todo.dueDate && <span className={`flex items-center gap-1 ${isPast(new Date(todo.dueDate)) && todo.status !== 'completed' ? 'text-rose-500' : ''}`}><Calendar className="w-3 h-3" /> {format(new Date(todo.dueDate), 'yyyy-MM-dd')}</span>}
              </div>
            </div>
            <button onClick={(e) => { e.stopPropagation(); deleteTodo(Number(todo.id!)); }} className="p-2 text-slate-700 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 className="w-5 h-5" /></button>
          </div>
        )) : (
          <div className="py-20 text-center bg-slate-900/20 rounded-3xl border border-dashed border-slate-800/60 flex flex-col items-center gap-4">
            <ListTodo className="w-12 h-12 text-slate-800" />
            <p className="text-slate-600 font-bold text-xs uppercase tracking-widest">任务清单为空</p>
          </div>
        )}
      </div>

      {selectedIds.size > 0 && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-2xl z-[110] animate-in slide-in-from-bottom-8">
          <div className="bg-slate-900 border border-indigo-500/30 rounded-3xl p-4 shadow-2xl flex items-center justify-between gap-4 backdrop-blur-md">
            <div className="flex items-center gap-4 px-2">
              <button onClick={() => setSelectedIds(new Set())} className="p-1 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
              <div className="text-xs font-bold text-white">已选择 {selectedIds.size} 项</div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => bulkUpdateStatus('completed')} className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest">确认完成</button>
              <button onClick={bulkDelete} className="px-4 py-2 bg-rose-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest">批量删除</button>
            </div>
          </div>
        </div>
      )}

      {showAddForm && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-6 animate-in fade-in">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowAddForm(false)}></div>
          <form onSubmit={handleAddTodo} className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6 animate-in zoom-in-95 overflow-y-auto max-h-[95vh]">
            <h3 className="text-xl font-bold text-white">新建待办事项</h3>
            <div className="space-y-4">
              <div className="space-y-1">
                 <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">事项名称</label>
                 <input autoFocus type="text" placeholder="事项名称..." value={newTitle} onChange={e => setNewTitle(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-white outline-none focus:border-indigo-500" />
              </div>
              <div className="space-y-1">
                 <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">所属办公区</label>
                 <select value={newOfficeArea} onChange={e => setNewOfficeArea(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-white outline-none focus:border-indigo-500">
                    {OFFICE_AREAS.map(o => <option key={o} value={o}>{o}</option>)}
                 </select>
              </div>
              <div className="space-y-1">
                 <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">详情描述</label>
                 <textarea placeholder="详情描述..." value={newDesc} onChange={e => setNewDesc(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-white outline-none focus:border-indigo-500 h-24 resize-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                   <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">优先级</label>
                   <select value={newPriority} onChange={e => setNewPriority(e.target.value as any)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-white outline-none">
                     <option value="low">低优先级</option>
                     <option value="medium">普通</option>
                     <option value="high">紧急</option>
                   </select>
                </div>
                <div className="space-y-1">
                   <label className="text-[10px] font-bold text-slate-500 uppercase ml-1">截至日期</label>
                   <input type="date" value={newDueDate} onChange={e => setNewDueDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-xl text-white outline-none" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-4 pb-4">
              <button type="button" onClick={() => setShowAddForm(false)} className="flex-1 py-4 text-slate-500 font-bold border border-slate-800 rounded-xl">取消</button>
              <button type="submit" className="flex-1 py-4 bg-indigo-600 text-white rounded-xl font-bold">创建事项</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default TodoCenter;

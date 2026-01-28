
import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  X, 
  FileText, 
  ListTodo, 
  ShieldAlert, 
  ArrowRight,
  Clock,
  Building2,
  Command,
  CornerDownLeft,
  Calendar,
  LayoutDashboard,
  Server,
  PieChart
} from 'lucide-react';
import { db } from '../db';
import { LogEntry, TodoEntry, SecurityLogEntry, OfficeArea, UserRole } from '../types';
import { format } from 'date-fns';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  globalOfficeArea: OfficeArea;
  onSelectLog: (id: number) => void;
  onNavigate: (tab: any) => void;
  userRole: UserRole;
  allowedTabs: string[];
}

const CommandPalette: React.FC<CommandPaletteProps> = ({ 
  isOpen, 
  onClose, 
  globalOfficeArea, 
  onSelectLog,
  onNavigate,
  userRole,
  allowedTabs
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{
    logs: LogEntry[],
    todos: TodoEntry[],
    security: SecurityLogEntry[]
  }>({ logs: [], todos: [], security: [] });
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    const performSearch = async () => {
      if (!query.trim()) {
        setResults({ logs: [], todos: [], security: [] });
        return;
      }

      const q = query.toLowerCase();
      
      const [logs, todos, security] = await Promise.all([
        db.logs.filter(l => l.title.toLowerCase().includes(q) || l.content.toLowerCase().includes(q)).limit(5).toArray(),
        db.todos.filter(t => t.title.toLowerCase().includes(q)).limit(5).toArray(),
        db.securityLogs.filter(s => s.sourceIp.includes(q) || s.description.toLowerCase().includes(q)).limit(5).toArray()
      ]);

      setResults({ logs, todos, security });
      setSelectedIndex(0);
    };

    const timer = setTimeout(performSearch, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const flattenedResults = [
    ...results.logs.map(l => ({ type: 'log', id: 'timeline', data: l })),
    ...results.todos.map(t => ({ type: 'todo', id: 'tasks', data: t })),
    ...results.security.map(s => ({ type: 'security', id: 'security', data: s }))
  ].filter(item => allowedTabs.includes(item.id));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % Math.max(1, flattenedResults.length));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + flattenedResults.length) % Math.max(1, flattenedResults.length));
    }
    if (e.key === 'Enter') {
      const selected = flattenedResults[selectedIndex];
      if (selected) {
        if (selected.type === 'log') onSelectLog(selected.data.id!);
        if (selected.type === 'todo') onNavigate('tasks');
        if (selected.type === 'security') onNavigate('security');
      }
    }
  };

  if (!isOpen) return null;

  const quickNavItems = [
    { id: 'add', label: '新建区域日志', tab: 'add', icon: FileText },
    { id: 'tasks', label: '查看待办中心', tab: 'tasks', icon: ListTodo },
    { id: 'security', label: '安全审计报告', tab: 'security', icon: ShieldAlert },
    { id: 'stats', label: '系统效能分析', tab: 'stats', icon: PieChart },
    { id: 'devices', label: '设备资产台账', tab: 'devices', icon: Server },
  ].filter(nav => allowedTabs.includes(nav.id));

  return (
    <div className="fixed inset-0 z-[300] flex items-start justify-center pt-[15vh] px-4">
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose}></div>
      
      <div 
        className={`relative w-full max-w-2xl bg-slate-900/90 border rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${globalOfficeArea === '双林办公区' ? 'border-purple-500/30' : 'border-indigo-500/30'}`}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-4 px-6 py-4 border-b border-slate-800">
          <Search className={`w-6 h-6 ${globalOfficeArea === '双林办公区' ? 'text-purple-400' : 'text-indigo-400'}`} />
          <input 
            ref={inputRef}
            type="text"
            placeholder="搜日志、指令或人员点位..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="flex-1 bg-transparent border-none outline-none text-lg font-bold text-white placeholder:text-slate-700"
          />
          <div className="flex items-center gap-1 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-500 font-bold">
            ESC
          </div>
        </div>

        <div ref={scrollRef} className="max-h-[60vh] overflow-y-auto custom-scrollbar p-2">
          {flattenedResults.length > 0 ? (
            <div className="space-y-1">
              {flattenedResults.map((item, idx) => (
                <div 
                  key={`${item.type}-${item.data.id}`}
                  onClick={() => {
                    if (item.type === 'log') onSelectLog(item.data.id!);
                    if (item.type === 'todo') onNavigate('tasks');
                    if (item.type === 'security') onNavigate('security');
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`
                    flex items-center gap-4 p-4 rounded-2xl cursor-pointer transition-all
                    ${selectedIndex === idx ? 'bg-indigo-600 text-white shadow-lg' : 'hover:bg-slate-800/60 text-slate-400'}
                  `}
                >
                  <div className={`p-2.5 rounded-xl ${selectedIndex === idx ? 'bg-white/10' : 'bg-slate-950/50'}`}>
                    {item.type === 'log' && <FileText className="w-5 h-5" />}
                    {item.type === 'todo' && <ListTodo className="w-5 h-5" />}
                    {item.type === 'security' && <ShieldAlert className="w-5 h-5 text-rose-500" />}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold truncate">{(item.data as any).title || (item.data as any).eventType}</span>
                      <span className={`text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${selectedIndex === idx ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-500'}`}>
                        {item.type}
                      </span>
                    </div>
                  </div>

                  {selectedIndex === idx && (
                    <div className="flex items-center gap-1 animate-in slide-in-from-right-2">
                       <span className="text-[10px] font-bold opacity-70">跳转</span>
                       <CornerDownLeft className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : query.trim() ? (
            <div className="py-20 text-center space-y-3 opacity-30">
              <Search className="w-10 h-10 mx-auto" />
              <p className="text-sm font-bold uppercase tracking-widest">无权限或未检索到</p>
            </div>
          ) : (
            <div className="p-6 grid grid-cols-2 gap-4">
               <div className="col-span-2 text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-2 px-2">快速操作 (Role Based)</div>
               {quickNavItems.map(nav => (
                 <button 
                  key={nav.tab}
                  onClick={() => onNavigate(nav.tab)}
                  className="flex items-center gap-3 p-4 bg-slate-950/50 hover:bg-indigo-600/10 border border-slate-800 rounded-2xl text-left group transition-all"
                 >
                   <nav.icon className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" />
                   <span className="text-xs font-bold text-slate-300 group-hover:text-white">{nav.label}</span>
                 </button>
               ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;

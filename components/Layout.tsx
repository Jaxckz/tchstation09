
import React from 'react';
import { 
  LayoutDashboard, 
  Plus, 
  History, 
  PieChart, 
  Search,
  Settings,
  Library,
  ListTodo,
  ShieldAlert,
  Building2,
  MapPin,
  Command,
  Globe,
  UserCircle2,
  LogOut,
  Power,
  Server,
  BookOpen,
  ClipboardList
} from 'lucide-react';
import { OfficeArea, UserRole, NavItem } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  globalOfficeArea: OfficeArea | '全局概览';
  userRole: UserRole;
  currentUser: string;
  onLogout: () => void;
  allowedTabs: string[];
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab, globalOfficeArea, userRole, currentUser, onLogout, allowedTabs }) => {
  const navItems: NavItem[] = [
    { id: 'dashboard', label: '工作概览', icon: LayoutDashboard },
    { id: 'tasks', label: '事项中心', icon: ListTodo },
    { id: 'reports', label: '协同月报', icon: ClipboardList },
    { id: 'security', label: '安防审计', icon: ShieldAlert },
    { id: 'devices', label: '设备台账', icon: Server },
    { id: 'knowledge', label: '技术手册', icon: BookOpen },
    { id: 'timeline', label: '日志追溯', icon: History },
    { id: 'add', label: '新建日志', icon: Plus },
    { id: 'stats', label: '效能统计', icon: PieChart },
    { id: 'search', label: '全局检索', icon: Search, shortcut: 'K' },
  ];

  const filteredNav = navItems.filter(item => allowedTabs.includes(item.id));

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case 'ADMIN': return { label: '超级管理员', color: 'text-indigo-400', bg: 'bg-indigo-500/10' };
      case 'ENGINEER': return { label: '技术工程师', color: 'text-emerald-400', bg: 'bg-emerald-500/10' };
      case 'SECURITY': return { label: '安防专员', color: 'text-rose-400', bg: 'bg-rose-500/10' };
    }
  };

  const roleInfo = getRoleLabel(userRole);

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-slate-950 text-slate-100">
      <aside className="hidden md:flex flex-col w-64 lg:w-72 bg-slate-900/30 border-r border-slate-800/40 sticky top-0 h-screen p-6 backdrop-blur-sm">
        <div className="flex items-center gap-3 mb-8 px-2">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Library className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-base tracking-tight text-white">技术部工作站</h1>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Broadcast Operations</p>
          </div>
        </div>

        <div className={`mb-6 p-4 rounded-2xl border ${roleInfo.bg} border-white/5 transition-all`}>
           <div className="flex items-center gap-2 mb-1.5">
              <UserCircle2 className={`w-3.5 h-3.5 ${roleInfo.color}`} />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">当前登录人员</span>
           </div>
           <div className="flex items-center justify-between">
              <span className="text-xs font-black text-white">{currentUser}</span>
              <span className={`text-[9px] font-bold ${roleInfo.color} uppercase`}>{roleInfo.label}</span>
           </div>
        </div>

        <div className={`mb-8 p-4 rounded-2xl border transition-all ${globalOfficeArea === '全局概览' ? 'bg-indigo-600/5 border-indigo-500/20' : (globalOfficeArea === '双林办公区' ? 'bg-purple-600/5 border-purple-500/20' : 'bg-emerald-600/5 border-emerald-500/20')}`}>
           <div className="flex items-center gap-2 mb-2">
              {globalOfficeArea === '全局概览' ? <Globe className="w-3.5 h-3.5 text-indigo-400" /> : <Building2 className={`w-3.5 h-3.5 ${globalOfficeArea === '双林办公区' ? 'text-purple-400' : 'text-emerald-400'}`} />}
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">环境上下文</span>
           </div>
           <span className="text-xs font-bold text-white">{globalOfficeArea}</span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto custom-scrollbar pr-1">
          {filteredNav.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`
                w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all relative group
                ${activeTab === item.id 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40' 
                  : 'text-slate-500 hover:text-slate-100 hover:bg-slate-800/40'}
              `}
            >
              <item.icon className="w-5 h-5 flex-none" />
              <span className="font-semibold text-sm flex-1 text-left">{item.label}</span>
              {item.shortcut && activeTab !== item.id && (
                <div className="hidden lg:flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-700 bg-slate-950 text-[10px] text-slate-600 font-bold group-hover:border-slate-500 transition-colors">
                  <Command className="w-2 h-2" />
                  {item.shortcut}
                </div>
              )}
            </button>
          ))}
        </nav>

        <div className="pt-6 border-t border-slate-800/60 space-y-1">
           <button onClick={() => setActiveTab('settings')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'settings' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-200'}`}>
              <Settings className="w-5 h-5" />
              <span className="font-semibold text-sm">系统设置</span>
           </button>
           <button onClick={onLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-all">
              <LogOut className="w-5 h-5" />
              <span className="font-semibold text-sm">安全退出</span>
           </button>
        </div>
      </aside>

      <main className="flex-1 min-h-0 pb-24 md:pb-10 pt-6 px-4 md:px-8 lg:px-12 max-w-7xl mx-auto w-full">
        <header className="flex items-center justify-between mb-8 py-2">
          <div className="flex items-center gap-4">
             <h2 className="text-xl font-bold tracking-tight text-white md:block hidden">
                {activeTab === 'settings' ? '系统设置与管理' : (navItems.find(i => i.id === activeTab)?.label)}
             </h2>
             <div className={`px-3 py-1 rounded-full border text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 ${globalOfficeArea === '全局概览' ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400' : (globalOfficeArea === '双林办公区' ? 'bg-purple-500/10 border-purple-500/20 text-purple-400' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400')}`}>
                {globalOfficeArea === '全局概览' ? <Globe className="w-3 h-3" /> : <MapPin className="w-3 h-3" />} 
                {globalOfficeArea}
             </div>
          </div>

          <div className="flex items-center gap-3 bg-slate-900/50 p-2 pl-4 rounded-2xl border border-slate-800">
             <div className="text-right">
                <p className="text-[10px] font-bold text-white leading-none">{currentUser}</p>
                <p className={`text-[8px] font-bold ${roleInfo.color} uppercase tracking-tighter mt-1`}>{roleInfo.label}</p>
             </div>
             <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${roleInfo.bg} ${roleInfo.color}`}>
                <UserCircle2 className="w-6 h-6" />
             </div>
          </div>
        </header>
        {children}
      </main>
      
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-lg border-t border-slate-800/60 h-16 z-50 flex items-center justify-around">
        {filteredNav.slice(0, 4).map((item) => (
          <button key={item.id} onClick={() => setActiveTab(item.id)} className={`flex flex-col items-center justify-center gap-1 flex-1 ${activeTab === item.id ? 'text-indigo-400' : 'text-slate-500'}`}>
            <item.icon className="w-5 h-5" />
            <span className="text-[9px] font-bold">{item.label}</span>
          </button>
        ))}
        <button onClick={onLogout} className="flex flex-col items-center justify-center gap-1 flex-1 text-rose-500">
          <Power className="w-5 h-5" />
          <span className="text-[9px] font-bold">退出</span>
        </button>
      </nav>
    </div>
  );
};

export default Layout;

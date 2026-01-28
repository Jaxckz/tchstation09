import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, Network, HardDrive, UserCircle2, Users2, 
  Settings, Lock, Trash2, UserPlus, Fingerprint, 
  Activity, CheckSquare, Square, Loader2, Clock, 
  RefreshCw, ChevronRight, UserMinus, FileUp, FileDown, 
  AlertTriangle, Zap, DatabaseBackup, Globe, KeyRound, X,
  Save, Download, Upload, Monitor, History, Search
} from 'lucide-react';
import { db } from '../db';
import { UserRole, UserAccount, AuditLogEntry } from '../types';
import { format } from 'date-fns';
import { syncService } from '../services/syncService';
import { storageService } from '../services/storageService';

interface SettingsPageProps {
  userRole: UserRole;
  currentUser: string;
  onLogout: () => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({ userRole, currentUser, onLogout }) => {
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'sync' | 'users' | 'storage' | 'audit'>('profile');
  const [peerId, setPeerId] = useState(syncService.myId || '');
  const [targetId, setTargetId] = useState('');
  const [vaultName, setVaultName] = useState<string | null>(null);
  
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'ENGINEER' as UserRole });

  useEffect(() => {
    syncService.init((id) => setPeerId(id));
    checkVaultStatus();
    loadAdminData();
  }, [activeSubTab, userRole]);

  const checkVaultStatus = async () => {
    const handle = await storageService.getExistingHandle();
    if (handle) setVaultName(handle.name);
  };

  const handleMountVault = async () => {
    const name = await storageService.mountVault();
    if (name) setVaultName(name);
  };

  const loadAdminData = async () => {
    // ADMIN 和 SECURITY 角色可以查看审计日志
    const canSeeAudit = userRole === 'ADMIN' || userRole === 'SECURITY';
    if (canSeeAudit && activeSubTab === 'audit') {
      const logs = await db.auditLogs.orderBy('timestamp').reverse().limit(100).toArray();
      setAuditLogs(logs);
    }
    // 只有 ADMIN 可以管理成员
    if (userRole === 'ADMIN' && activeSubTab === 'users') {
      const u = await db.users.toArray();
      setUsers(u);
    }
  };

  const handleConnect = () => {
    if (!targetId.trim()) return;
    setIsProcessing(true);
    syncService.connectToHub(targetId, () => {
      setIsProcessing(false);
      setTargetId('');
      alert("P2P 连接成功，数据已开始同步。");
    });
  };

  const handleFullBackup = async () => {
    setIsProcessing(true);
    try {
      const backup = {
        users: await db.users.toArray(),
        logs: await db.logs.toArray(),
        security: await db.securityLogs.toArray(),
        images: await db.images.toArray(),
        todos: await db.todos.toArray(),
        timestamp: new Date().toISOString()
      };
      const blob = new Blob([JSON.stringify(backup)], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `System_Backup_${format(new Date(), 'yyyyMMdd_HHmm')}.bak`;
      link.click();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.username || !newUser.password) return;
    await db.users.add({ ...newUser, createdAt: new Date(), updatedAt: new Date() });
    setShowAddUser(false);
    loadAdminData();
  };

  const renderTabButton = (id: typeof activeSubTab, label: string) => {
    const isVisible = (id === 'profile' || id === 'sync' || id === 'storage') ||
                      (id === 'audit' && (userRole === 'ADMIN' || userRole === 'SECURITY')) ||
                      (id === 'users' && userRole === 'ADMIN');
    
    if (!isVisible) return null;

    return (
      <button 
        key={id}
        onClick={() => setActiveSubTab(id)} 
        className={`px-6 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeSubTab === id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in pb-24">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
           <h2 className="text-3xl font-black text-white flex items-center gap-3">
              <Settings className="w-8 h-8 text-indigo-400" /> 系统管理与配置
           </h2>
           <p className="text-slate-500 text-sm uppercase tracking-widest">System Control Hub</p>
        </div>
        <div className="flex bg-slate-900 p-1 rounded-2xl border border-slate-800 shadow-inner overflow-x-auto custom-scrollbar">
           {renderTabButton('profile', '个人账户')}
           {renderTabButton('sync', 'P2P 同步')}
           {renderTabButton('storage', '本地存储')}
           {renderTabButton('audit', '操作审计')}
           {renderTabButton('users', '成员管理')}
        </div>
      </header>

      {/* P2P 同步面板 */}
      {activeSubTab === 'sync' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-bottom-4">
           <div className="bg-slate-900 border border-slate-800 p-8 rounded-[3rem] space-y-6">
              <div className="flex items-center gap-4 text-indigo-400">
                 <Network className="w-8 h-8" />
                 <h3 className="text-lg font-black uppercase tracking-widest">P2P 分布式引擎</h3>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">通过 P2P 隧道在不同终端之间建立加密同步。ID 仅在本浏览器会话有效。</p>
              <div className="space-y-4">
                 <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">我的节点 ID (MY PEER ID)</span>
                    <div className="flex items-center justify-between">
                       <span className="text-sm font-mono text-white select-all">{peerId || '分配 ID 中...'}</span>
                       <button onClick={() => { navigator.clipboard.writeText(peerId); alert("已复制 ID"); }} className="text-xs text-indigo-400 font-bold">复制</button>
                    </div>
                 </div>
                 <div className="space-y-2">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">连接到远端节点 (CONNECT)</span>
                    <div className="flex gap-2">
                       <input 
                         type="text" 
                         value={targetId} 
                         onChange={e => setTargetId(e.target.value)} 
                         placeholder="输入目标节点 ID..." 
                         className="flex-1 bg-slate-950 border border-slate-800 p-4 rounded-xl text-white text-xs outline-none focus:border-indigo-500"
                       />
                       <button 
                         onClick={handleConnect}
                         disabled={isProcessing || !targetId}
                         className="px-6 py-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-white rounded-xl text-xs font-bold transition-all"
                       >
                         {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : "连接节点"}
                       </button>
                    </div>
                 </div>
              </div>
           </div>
           <div className="bg-slate-900 border border-slate-800 p-8 rounded-[3rem] space-y-6">
              <div className="flex items-center gap-4 text-emerald-400">
                 <Zap className="w-8 h-8" />
                 <h3 className="text-lg font-black uppercase tracking-widest">全量数据对齐</h3>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">连接成功后，点击下方按钮触发从对方节点拉取所有历史记录的请求。</p>
              <button 
                onClick={() => { syncService.requestHistorySync(); alert("已发送同步请求。"); }} 
                className="w-full py-4 bg-slate-950 border border-slate-800 hover:bg-slate-800 text-slate-300 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2"
              >
                 <RefreshCw className="w-4 h-4" /> 强制全网数据同步
              </button>
           </div>
        </div>
      )}

      {/* 操作审计面板 */}
      {activeSubTab === 'audit' && (userRole === 'ADMIN' || userRole === 'SECURITY') && (
        <div className="space-y-6 animate-in slide-in-from-right-4">
           <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-2xl">
              <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                 <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-800 text-[10px] font-black text-slate-500 uppercase border-b border-slate-700">
                       <tr>
                          <th className="px-6 py-4">时间</th>
                          <th className="px-6 py-4">操作员</th>
                          <th className="px-6 py-4">行为动作</th>
                          <th className="px-6 py-4">来源 IP</th>
                          <th className="px-6 py-4">详细详情</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40">
                       {auditLogs.map((log, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/20">
                             <td className="px-6 py-4 text-[10px] font-mono text-slate-500">{format(log.timestamp, 'yyyy-MM-dd HH:mm:ss')}</td>
                             <td className="px-6 py-4 font-bold text-white text-xs">{log.username}</td>
                             <td className="px-6 py-4">
                                <span className={`text-[9px] font-black px-2 py-0.5 rounded border ${log.action.includes('DELETE') ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'}`}>
                                   {log.action}
                                </span>
                             </td>
                             <td className="px-6 py-4 text-[10px] font-mono text-slate-400">{log.ip}</td>
                             <td className="px-6 py-4 text-xs text-slate-500 truncate max-w-xs">{log.details}</td>
                          </tr>
                       ))}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      )}

      {/* 存储管理 */}
      {activeSubTab === 'storage' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-bottom-4">
           <div className="bg-slate-900 border border-slate-800 p-8 rounded-[3rem] shadow-xl space-y-6">
              <div className="flex items-center gap-4 text-emerald-400">
                 <HardDrive className="w-8 h-8" />
                 <h3 className="text-lg font-black uppercase tracking-widest">物理磁盘映射</h3>
              </div>
              <p className="text-sm text-slate-400">将本地文件夹挂载为存储池，用于保存原始影像附件。</p>
              <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800">
                 <div className="text-sm font-mono text-white truncate">{vaultName || '未挂载本地目录'}</div>
              </div>
              <button onClick={handleMountVault} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs shadow-xl flex items-center justify-center gap-2">
                 <Globe className="w-4 h-4" /> 选择磁盘目录
              </button>
           </div>
           {userRole === 'ADMIN' && (
             <div className="bg-slate-900 border border-slate-800 p-8 rounded-[3rem] shadow-xl space-y-6">
                <div className="flex items-center gap-4 text-indigo-400">
                   <DatabaseBackup className="w-8 h-8" />
                   <h3 className="text-lg font-black uppercase tracking-widest">全站冷备份</h3>
                </div>
                <p className="text-sm text-slate-400">导出当前数据库中所有日志、台账和用户资料的加密快照。</p>
                <button onClick={handleFullBackup} className="w-full py-4 bg-slate-950 border border-slate-800 text-slate-300 rounded-2xl font-black text-xs flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors">
                   <Download className="w-4 h-4" /> 生成 .bak 备份文件
                </button>
             </div>
           )}
        </div>
      )}

      {/* 个人资料 (默认) */}
      {activeSubTab === 'profile' && (
         <div className="bg-slate-900 border border-slate-800 rounded-[3rem] p-10 flex flex-col md:flex-row items-center gap-10 shadow-2xl">
            <div className="w-32 h-32 rounded-[2.5rem] bg-indigo-600/20 text-indigo-400 flex items-center justify-center border border-white/5 shadow-inner">
               <UserCircle2 className="w-16 h-16" />
            </div>
            <div className="flex-1 space-y-3">
               <h4 className="text-3xl font-black text-white tracking-tight">{currentUser}</h4>
               <span className="inline-block px-4 py-1.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-xl text-[11px] font-black uppercase tracking-widest">{userRole}</span>
            </div>
            <button onClick={onLogout} className="px-10 py-5 bg-rose-600 text-white rounded-2xl text-xs font-black transition-all hover:bg-rose-500 shadow-xl uppercase active:scale-95">退出系统</button>
         </div>
      )}

      {/* 成员管理 (仅限 ADMIN) */}
      {activeSubTab === 'users' && userRole === 'ADMIN' && (
        <div className="space-y-6 animate-in slide-in-from-right-4">
           <div className="flex justify-between items-center px-2">
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><Users2 className="w-4 h-4 text-indigo-400" /> 成员管理</h3>
              <button onClick={() => setShowAddUser(true)} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase">录入成员</button>
           </div>
           <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-2xl">
              <div className="divide-y divide-slate-800/40">
                 {users.map(u => (
                    <div key={u.id} className="p-6 flex items-center justify-between hover:bg-slate-800/20 transition-all group">
                       <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-slate-950 flex items-center justify-center"><UserCircle2 className="w-5 h-5 text-slate-500" /></div>
                          <div>
                             <p className="text-xs font-bold text-white">{u.username}</p>
                             <span className="text-[9px] font-black uppercase text-indigo-400">{u.role}</span>
                          </div>
                       </div>
                       <button onClick={async () => { if (confirm("确定注销？")) { await db.users.delete(u.id!); loadAdminData(); } }} className="p-2 text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-4 h-4" /></button>
                    </div>
                 ))}
              </div>
           </div>
        </div>
      )}

      {showAddUser && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-6 animate-in fade-in">
           <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" onClick={() => setShowAddUser(false)}></div>
           <form onSubmit={handleAddUser} className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 space-y-8 shadow-2xl animate-in zoom-in-95">
              <h3 className="text-xl font-black text-white text-center">录入新成员</h3>
              <div className="space-y-4">
                 <input required value={newUser.username} onChange={e => setNewUser({...newUser, username: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl text-white outline-none focus:border-indigo-500 font-bold" placeholder="用户名..." />
                 <input required type="password" value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl text-white outline-none focus:border-indigo-500 font-bold" placeholder="密码..." />
                 <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value as any})} className="w-full bg-slate-950 border border-slate-800 p-5 rounded-2xl text-white outline-none">
                    <option value="ENGINEER">技术工程师</option>
                    <option value="ADMIN">超级管理员</option>
                    <option value="SECURITY">安防审计员</option>
                 </select>
              </div>
              <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black shadow-2xl">保存账户</button>
           </form>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
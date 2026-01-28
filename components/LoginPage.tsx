
import React, { useState, useEffect } from 'react';
import { 
  Lock, 
  ShieldCheck, 
  Cpu, 
  Terminal, 
  AlertCircle, 
  Loader2, 
  ChevronRight,
  UserCircle2,
  KeyRound,
  Fingerprint,
  User
} from 'lucide-react';
import { UserRole } from '../types';
import { db } from '../db';

interface LoginPageProps {
  onLogin: (role: UserRole, username: string) => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [bootStep, setBootStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setBootStep(prev => prev < 4 ? prev + 1 : prev);
    }, 400);
    return () => clearInterval(timer);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
       setErrorMessage("请输入您的署名以继续");
       setError(true);
       return;
    }

    setIsAuthenticating(true);
    setError(false);

    // Dynamic lookup in users table
    const user = await db.users.where('username').equals(username.trim()).first();
    
    setTimeout(async () => {
      if (user && user.password === password) {
        // Capture IP for Session
        let ip = 'Unknown';
        try {
          const res = await fetch('https://api.ipify.org?format=json');
          const data = await res.json();
          ip = data.ip;
          sessionStorage.setItem('client_ip', ip);
        } catch(e) { ip = '127.0.0.1'; sessionStorage.setItem('client_ip', ip); }

        // Record Login Audit
        await db.auditLogs.add({
          username: user.username,
          action: 'LOGIN',
          details: `Web Interface session started`,
          ip: ip,
          timestamp: new Date()
        });
        onLogin(user.role, user.username);
      } else {
        setError(true);
        setErrorMessage(user ? "密码验证失败" : "用户账户不存在");
        setIsAuthenticating(false);
        setPassword('');
      }
    }, 1200);
  };

  const bootMessages = [
    "正在加载内核模块...",
    "正在建立加密隧道...",
    "正在校验本地生物识别节点...",
    "正在同步区域数据底座...",
    "系统就绪，请验证身份"
  ];

  return (
    <div className="fixed inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 overflow-hidden">
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]"></div>
      </div>

      <div className="relative w-full max-w-md space-y-8">
        <div className="text-center space-y-4">
           <div className="relative inline-block">
              <div className="w-20 h-20 bg-indigo-600 rounded-[2rem] mx-auto flex items-center justify-center shadow-2xl shadow-indigo-500/40 animate-pulse">
                <ShieldCheck className="w-10 h-10 text-white" />
              </div>
              <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-slate-900 border border-slate-800 rounded-full flex items-center justify-center shadow-lg">
                <Fingerprint className="w-4 h-4 text-indigo-400" />
              </div>
           </div>
           
           <div className="space-y-1">
              <h1 className="text-2xl font-black text-white tracking-tighter uppercase">技术部保障工作站</h1>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.3em]">Broadcast Security & Operations v14.0</p>
           </div>
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl space-y-6 border-t-white/5 relative">
           <div className="space-y-1.5 font-mono">
              <div className="flex items-center gap-2">
                 <Terminal className="w-3 h-3 text-indigo-400" />
                 <span className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">{bootMessages[bootStep]}</span>
              </div>
              <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                 <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${(bootStep / 4) * 100}%` }}></div>
              </div>
           </div>

           <form onSubmit={handleLogin} className={`space-y-5 transition-all duration-500 ${bootStep < 4 ? 'opacity-20 pointer-events-none' : 'opacity-100'}`}>
              <div className="space-y-2">
                 <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">账户名称 / USERNAME</label>
                 <div className="relative group">
                    <input 
                      disabled={isAuthenticating}
                      type="text" 
                      placeholder="输入您的账号..."
                      value={username}
                      onChange={e => setUsername(e.target.value)}
                      className={`w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 p-4 rounded-2xl outline-none text-white font-bold transition-all shadow-inner`}
                    />
                    <div className="absolute right-5 top-1/2 -translate-y-1/2">
                       <User className="w-4 h-4 text-slate-700" />
                    </div>
                 </div>
              </div>

              <div className="space-y-2">
                 <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">访问令牌 / TOKEN</label>
                 <div className="relative group">
                    <input 
                      disabled={isAuthenticating}
                      type="password" 
                      placeholder="••••••••"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className={`w-full bg-slate-950 border ${error ? 'border-rose-500 animate-shake' : 'border-slate-800 focus:border-indigo-500'} p-4 rounded-2xl outline-none text-white text-center font-black tracking-[0.5em] transition-all shadow-inner`}
                    />
                    <div className="absolute right-5 top-1/2 -translate-y-1/2">
                       {isAuthenticating ? <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" /> : <KeyRound className="w-4 h-4 text-slate-700" />}
                    </div>
                 </div>
                 {error && (
                   <div className="flex items-center justify-center gap-2 text-rose-500 animate-in fade-in slide-in-from-top-2">
                      <AlertCircle className="w-3 h-3" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">{errorMessage}</span>
                   </div>
                 )}
              </div>

              <button 
                type="submit"
                disabled={isAuthenticating || !password || !username}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-2xl font-bold text-sm transition-all shadow-xl shadow-indigo-900/40 flex items-center justify-center gap-3 group active:scale-[0.98]"
              >
                {isAuthenticating ? '正在建立安全会话...' : '验证并进入'}
                {!isAuthenticating && <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
              </button>
           </form>

           <div className="text-center">
              <p className="text-[9px] text-slate-600 font-bold uppercase leading-relaxed">
                内部专用系统 • 严禁未授权访问<br/>
                基于账户审计的多维数据隔离策略已启用
              </p>
           </div>
        </div>
      </div>

      <div className="mt-10 flex gap-12 text-[9px] font-bold text-slate-800 uppercase tracking-[0.2em]">
         <div className="flex items-center gap-2"><Cpu className="w-3 h-3" /> System Ready</div>
         <div className="flex items-center gap-2"><Lock className="w-3 h-3" /> Vault Enabled</div>
         <div className="flex items-center gap-2"><UserCircle2 className="w-3 h-3" /> Multi-User</div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-8px); }
          75% { transform: translateX(8px); }
        }
        .animate-shake { animation: shake 0.2s ease-in-out 0s 2; }
      `}} />
    </div>
  );
};

export default LoginPage;


import React, { useState, useEffect, useMemo } from 'react';
import { 
  Server, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  Trash2, 
  Edit3, 
  ChevronDown, 
  Calendar, 
  ShieldCheck, 
  AlertTriangle, 
  MoreVertical,
  X,
  Check,
  Building2,
  Cpu,
  User,
  History,
  Tag,
  MapPin,
  Clock,
  ArrowRight,
  Monitor
} from 'lucide-react';
import { db } from '../db';
import { 
  DeviceEntry, 
  DeviceType, 
  DeviceStatus, 
  OfficeArea, 
  DEVICE_TYPES, 
  DEVICE_STATUS, 
  BROADCAST_LOCATIONS, 
  OFFICE_AREAS,
  UserRole
} from '../types';
import { format, isPast, addMonths } from 'date-fns';

interface DeviceLedgerProps {
  globalOfficeArea?: OfficeArea;
  currentUser: string;
  userRole: UserRole;
}

const DeviceLedger: React.FC<DeviceLedgerProps> = ({ globalOfficeArea, currentUser, userRole }) => {
  const [devices, setDevices] = useState<DeviceEntry[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingDevice, setEditingDevice] = useState<DeviceEntry | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Form states
  const initialFormState: Partial<DeviceEntry> = {
    name: '',
    model: '',
    sn: '',
    assetId: '',
    type: DEVICE_TYPES[0],
    officeArea: globalOfficeArea || OFFICE_AREAS[0],
    location: BROADCAST_LOCATIONS[0],
    manager: currentUser,
    purchaseDate: format(new Date(), 'yyyy-MM-dd'),
    warrantyDate: format(addMonths(new Date(), 36), 'yyyy-MM-dd'),
    status: DEVICE_STATUS[0],
    maintenanceHistory: []
  };

  const [formData, setFormData] = useState<Partial<DeviceEntry>>(initialFormState);

  useEffect(() => {
    loadDevices();
  }, [globalOfficeArea]);

  const loadDevices = async () => {
    let collection = db.devices.orderBy('updatedAt').reverse();
    let data = await collection.toArray();
    
    if (globalOfficeArea) {
      data = data.filter(d => d.officeArea === globalOfficeArea);
    }
    setDevices(data);
  };

  const filteredDevices = useMemo(() => {
    return devices.filter(d => {
      const matchSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          d.sn.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          d.assetId.toLowerCase().includes(searchQuery.toLowerCase());
      const matchType = filterType === 'all' || d.type === filterType;
      const matchStatus = filterStatus === 'all' || d.status === filterStatus;
      return matchSearch && matchType && matchStatus;
    });
  }, [devices, searchQuery, filterType, filterStatus]);

  const handleAddOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.sn) {
      alert('请填写设备名称及序列号');
      return;
    }

    const entry: DeviceEntry = {
      ...(formData as DeviceEntry),
      createdAt: editingDevice?.createdAt || new Date(),
      updatedAt: new Date(),
      author: currentUser
    };

    if (editingDevice?.id) {
      // Fixed: Cast entry to any for Dexie update to handle complex object structures in TypeScript
      await db.devices.update(Number(editingDevice.id), entry as any);
    } else {
      await db.devices.add(entry);
    }

    setFormData(initialFormState);
    setEditingDevice(null);
    setShowAddForm(false);
    loadDevices();
  };

  // AUDITED DELETION LOGIC
  const deleteDevice = async (id: number) => {
    if (confirm('警告：确定永久删除该设备台账吗？该操作不可撤销。')) {
      try {
        await db.devices.delete(Number(id));
        await loadDevices();
      } catch (err) {
        console.error("Device deletion failure:", err);
        alert("删除记录失败，请检查数据库状态。");
      }
    }
  };

  const exportLedger = () => {
    const header = 'ID,设备名称,型号,序列号,资产编号,类型,区域,位置,负责人,购置日期,过保日期,状态\n';
    const rows = filteredDevices.map(d => 
      `${d.id},${d.name},${d.model},${d.sn},${d.assetId},${d.type},${d.officeArea},${d.location},${d.manager},${d.purchaseDate},${d.warrantyDate},${d.status}`
    ).join('\n');
    const content = "\ufeff" + header + rows;
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Equipment_Ledger_${format(new Date(), 'yyyyMMdd')}.csv`;
    link.click();
  };

  const getStatusColor = (status: DeviceStatus) => {
    switch (status) {
      case '在运 (Active)': return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case '维修 (Repairing)': return 'text-rose-500 bg-rose-500/10 border-rose-500/20';
      case '备用 (Standby)': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      default: return 'text-slate-500 bg-slate-500/10 border-slate-500/20';
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-32">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
             <ShieldCheck className="w-4 h-4 text-emerald-500" />
             <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">广电数字化资产底座</span>
          </div>
          <h2 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
             <Server className="w-8 h-8 text-indigo-500" /> 设备数字化台账
          </h2>
          <p className="text-slate-500 font-medium text-sm mt-2">集中管理全域物理设备资产，实现全生命周期溯源。</p>
        </div>
        <div className="flex flex-wrap gap-3">
           <button onClick={exportLedger} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-xs flex items-center gap-2 transition-all">
              <Download className="w-4 h-4" /> 导出 CSV 台账
           </button>
           <button onClick={() => { setFormData(initialFormState); setEditingDevice(null); setShowAddForm(true); }} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg flex items-center gap-2 transition-all active:scale-95">
              <Plus className="w-4 h-4" /> 录入新设备
           </button>
        </div>
      </header>

      {/* 过滤控制台 */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-[2rem] flex flex-wrap items-center gap-6 shadow-sm">
         <div className="flex-1 min-w-[300px] relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
            <input 
              type="text" 
              placeholder="搜索设备名、S/N、资产编号..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 p-3 pl-11 rounded-xl outline-none focus:border-indigo-500 text-sm text-slate-200 transition-all"
            />
         </div>
         <div className="flex items-center gap-4">
            <div className="space-y-1">
               <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest ml-1">设备类型</span>
               <select value={filterType} onChange={e => setFilterType(e.target.value)} className="bg-slate-950 px-4 py-2.5 rounded-xl border border-slate-800 text-xs font-bold text-slate-300 outline-none w-40">
                  <option value="all">所有类型</option>
                  {DEVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
               </select>
            </div>
            <div className="space-y-1">
               <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest ml-1">运行状态</span>
               <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="bg-slate-950 px-4 py-2.5 rounded-xl border border-slate-800 text-xs font-bold text-slate-300 outline-none w-40">
                  <option value="all">所有状态</option>
                  {DEVICE_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
               </select>
            </div>
         </div>
      </div>

      {/* 台账卡片流 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
         {filteredDevices.length > 0 ? filteredDevices.map(device => {
           const isOutOfWarranty = isPast(new Date(device.warrantyDate));
           return (
             <div key={device.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 hover:border-slate-700 transition-all relative group shadow-sm">
                <div className="flex justify-between items-start">
                   <div className={`p-3 rounded-2xl bg-indigo-500/10 text-indigo-400`}>
                      <Monitor className="w-6 h-6" />
                   </div>
                   <div className="flex items-center gap-2">
                      <span className={`text-[9px] font-black px-2.5 py-1 rounded-lg border uppercase ${getStatusColor(device.status)}`}>
                         {device.status.split(' ')[0]}
                      </span>
                      {userRole === 'ADMIN' && (
                        <div className="relative group/menu">
                           <button className="p-1.5 text-slate-700 hover:text-white"><MoreVertical className="w-4 h-4" /></button>
                           <div className="absolute right-0 top-full mt-2 w-32 bg-slate-950 border border-slate-800 rounded-xl shadow-2xl p-1 hidden group-hover/menu:block z-20">
                              <button onClick={() => { setEditingDevice(device); setFormData(device); setShowAddForm(true); }} className="w-full text-left px-3 py-2 text-[10px] font-bold text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg flex items-center gap-2">
                                 <Edit3 className="w-3 h-3" /> 编辑信息
                              </button>
                              <button onClick={() => deleteDevice(Number(device.id!))} className="w-full text-left px-3 py-2 text-[10px] font-bold text-rose-500 hover:bg-rose-500/10 rounded-lg flex items-center gap-2">
                                 <Trash2 className="w-3 h-3" /> 永久下线
                              </button>
                           </div>
                        </div>
                      )}
                   </div>
                </div>

                <div className="space-y-1">
                   <h3 className="text-base font-bold text-white group-hover:text-indigo-400 transition-colors">{device.name}</h3>
                   <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      <Tag className="w-3 h-3" /> {device.type}
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-950/50 p-4 rounded-2xl border border-slate-800/40">
                   <div className="space-y-0.5">
                      <p className="text-[9px] font-bold text-slate-600 uppercase">Model</p>
                      <p className="text-xs font-mono text-slate-200 truncate">{device.model}</p>
                   </div>
                   <div className="space-y-0.5">
                      <p className="text-[9px] font-bold text-slate-600 uppercase">S/N</p>
                      <p className="text-xs font-mono text-slate-200 truncate">{device.sn}</p>
                   </div>
                   <div className="space-y-0.5">
                      <p className="text-[9px] font-bold text-slate-600 uppercase">Location</p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-200">
                         <MapPin className="w-3 h-3 text-emerald-500" /> <span className="truncate">{device.location}</span>
                      </div>
                   </div>
                   <div className="space-y-0.5">
                      <p className="text-[9px] font-bold text-slate-600 uppercase">Owner</p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-200">
                         <User className="w-3 h-3 text-indigo-400" /> <span>{device.manager}</span>
                      </div>
                   </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                   <div className="space-y-1">
                      <p className="text-[9px] font-bold text-slate-600 uppercase">保修状态</p>
                      <div className={`flex items-center gap-1.5 text-[10px] font-bold ${isOutOfWarranty ? 'text-rose-500' : 'text-emerald-500'}`}>
                         <Clock className="w-3.5 h-3.5" /> 
                         {isOutOfWarranty ? '已过保' : `保至 ${device.warrantyDate}`}
                      </div>
                   </div>
                   {device.maintenanceHistory.length > 0 && (
                     <div className="text-[9px] font-bold text-indigo-400 bg-indigo-500/5 px-2 py-1 rounded border border-indigo-500/10">
                        {device.maintenanceHistory.length} 次维护
                     </div>
                   )}
                </div>
             </div>
           );
         }) : (
           <div className="col-span-full py-32 text-center bg-slate-900/40 rounded-[2.5rem] border border-dashed border-slate-800/60 flex flex-col items-center gap-4">
              <Server className="w-12 h-12 text-slate-800" />
              <p className="text-slate-600 font-bold text-sm uppercase tracking-widest">暂无匹配设备数据</p>
           </div>
         )}
      </div>

      {/* 侧边录入面板 (抽屉式) */}
      {showAddForm && (
        <div className="fixed inset-0 z-[500] flex items-center justify-end animate-in fade-in duration-300">
           <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowAddForm(false)}></div>
           <div className="relative w-full max-w-xl h-full bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-500">
              <header className="p-8 border-b border-slate-800 flex items-center justify-between">
                 <div className="space-y-1">
                    <h3 className="text-xl font-bold text-white tracking-tight">{editingDevice ? '修改设备台账' : '录入新物理资产'}</h3>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">System Equipment Asset Ledger</p>
                 </div>
                 <button onClick={() => setShowAddForm(false)} className="p-3 bg-slate-950 rounded-2xl text-slate-500 hover:text-white transition-all"><X className="w-6 h-6" /></button>
              </header>

              <form onSubmit={handleAddOrUpdate} className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-8">
                 <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-6">
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">设备名称 (必填)</label>
                          <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-white outline-none focus:border-indigo-500" placeholder="例如: 播控主核心交换机" />
                       </div>
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">设备型号</label>
                          <input type="text" value={formData.model} onChange={e => setFormData({...formData, model: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-white outline-none focus:border-indigo-500" placeholder="例如: N9K-C93180YC" />
                       </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">序列号 (S/N)</label>
                          <input type="text" value={formData.sn} onChange={e => setFormData({...formData, sn: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-indigo-400 font-mono text-sm outline-none focus:border-indigo-500" placeholder="FDO12345678" />
                       </div>
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">资产编号</label>
                          <input type="text" value={formData.assetId} onChange={e => setFormData({...formData, assetId: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-400 outline-none focus:border-indigo-500" placeholder="GD-ZCC-2024-001" />
                       </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">设备类型</label>
                          <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as DeviceType})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-200 outline-none">
                             {DEVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                       </div>
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">运行状态</label>
                          <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as DeviceStatus})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-200 outline-none">
                             {DEVICE_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                       </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">所属办公区</label>
                          <select value={formData.officeArea} onChange={e => setFormData({...formData, officeArea: e.target.value as OfficeArea})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-200 outline-none">
                             {OFFICE_AREAS.map(o => <option key={o} value={o}>{o}</option>)}
                          </select>
                       </div>
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">具体物理位置</label>
                          <select value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-200 outline-none">
                             {BROADCAST_LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                          </select>
                       </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">购置日期</label>
                          <input type="date" value={formData.purchaseDate} onChange={e => setFormData({...formData, purchaseDate: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-300 outline-none" />
                       </div>
                       <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">过保日期</label>
                          <input type="date" value={formData.warrantyDate} onChange={e => setFormData({...formData, warrantyDate: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 rounded-2xl text-slate-300 outline-none" />
                       </div>
                    </div>

                    <div className="space-y-2">
                       <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">设备责任人</label>
                       <div className="relative">
                          <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                          <input type="text" value={formData.manager} onChange={e => setFormData({...formData, manager: e.target.value})} className="w-full bg-slate-950 border border-slate-800 p-4 pl-12 rounded-2xl text-white outline-none" />
                       </div>
                    </div>
                 </div>

                 {editingDevice && (
                    <div className="space-y-4 pt-6 border-t border-slate-800">
                       <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-white flex items-center gap-2"><History className="w-4 h-4 text-indigo-400" /> 维保记录摘要</h4>
                          <button type="button" onClick={() => {
                             const content = prompt('输入维保详情:');
                             if (content) {
                                const newRecord = { id: crypto.randomUUID(), date: new Date(), content, technician: currentUser };
                                setFormData({ ...formData, maintenanceHistory: [newRecord, ...(formData.maintenanceHistory || [])] });
                             }
                          }} className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">添加记录</button>
                       </div>
                       <div className="space-y-3">
                          {formData.maintenanceHistory?.map(record => (
                             <div key={record.id} className="bg-slate-950 border border-slate-800/60 p-4 rounded-2xl space-y-2">
                                <div className="flex justify-between items-center text-[9px] font-bold uppercase">
                                   <span className="text-indigo-400">{format(new Date(record.date), 'yyyy-MM-dd HH:mm')}</span>
                                   <span className="text-slate-600">BY: {record.technician}</span>
                                </div>
                                <p className="text-xs text-slate-400 leading-relaxed">{record.content}</p>
                             </div>
                          ))}
                       </div>
                    </div>
                 )}
              </form>

              <footer className="p-8 border-t border-slate-800 bg-slate-900/50 flex gap-4">
                 <button type="button" onClick={() => setShowAddForm(false)} className="flex-1 py-4 bg-slate-950 text-slate-500 hover:text-white rounded-2xl font-bold text-sm transition-all border border-slate-800">取消</button>
                 <button onClick={handleAddOrUpdate} className="flex-[2] py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-sm shadow-xl flex items-center justify-center gap-3 transition-all active:scale-[0.98]">
                    <Check className="w-5 h-5" /> {editingDevice ? '确认修改' : '保存台账记录'}
                 </button>
              </footer>
           </div>
        </div>
      )}
    </div>
  );
};

export default DeviceLedger;

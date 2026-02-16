import React, { useState, useEffect } from 'react';
import { 
  Users, Building2, Plus, Edit3, Trash2, ToggleLeft, ToggleRight, 
  Search, ChevronDown, ChevronUp, Crown, Shield, X,
  DollarSign, Car, Key, RefreshCw
} from 'lucide-react';
import Modal from './Modal';
import { Tenant, PLAN_LIMITS, SubscriptionPlan, AppUser } from '../types';
import {
  loadAllTenants, addTenant, updateTenant, toggleTenantActive, deleteTenant,
  getSuperAdminStats, loadTenantUsers, addTenantUser, deleteTenantUser
} from '../neonService';

interface SuperAdminProps {
  onBackup: () => void;
  onRestore: () => void;
  onReset: () => void;
}

const SuperAdmin: React.FC<SuperAdminProps> = ({ onBackup, onRestore, onReset }) => {
  const [isMasterPasswordOpen, setIsMasterPasswordOpen] = useState(false);
  const [masterPassword, setMasterPassword] = useState('');
  const [isVerified, setIsVerified] = useState(() => localStorage.getItem('loop_super_verified') === 'true');
  
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterPlan, setFilterPlan] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [expandedTenant, setExpandedTenant] = useState<string | null>(null);
  const [tenantUsers, setTenantUsers] = useState<AppUser[]>([]);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  // New tenant form
  const [form, setForm] = useState({
    name: '', ownerName: '', email: '', phone: '',
    subscriptionPlan: 'basic' as SubscriptionPlan,
    subscriptionEnd: '', maxCars: 10, maxUsers: 3,
    notes: '', adminPassword: '123456'
  });

  // New user form
  const [userForm, setUserForm] = useState({ email: '', name: '', password: '123456' });

  const handleVerifyPassword = () => {
    if (masterPassword === 'admin@loop2026') {
      setIsVerified(true);
      localStorage.setItem('loop_super_verified', 'true');
      setMasterPassword('');
      setIsMasterPasswordOpen(false);
    } else {
      alert('كلمة المرور غير صحيحة');
      setMasterPassword('');
    }
  };

  const loadData = async () => {
    setLoading(true);
    const [tenantsList, statsData] = await Promise.all([loadAllTenants(), getSuperAdminStats()]);
    setTenants(tenantsList);
    setStats(statsData);
    setLoading(false);
  };

  useEffect(() => {
    if (isVerified) loadData();
  }, [isVerified]);

  const resetForm = () => {
    setForm({ name: '', ownerName: '', email: '', phone: '', subscriptionPlan: 'basic', subscriptionEnd: '', maxCars: 10, maxUsers: 3, notes: '', adminPassword: '123456' });
  };

  const handleAddTenant = async () => {
    if (!form.name || !form.email || !form.ownerName) {
      alert('يرجى ملء جميع الحقول المطلوبة');
      return;
    }
    const limits = PLAN_LIMITS[form.subscriptionPlan];
    const success = await addTenant({
      ...form,
      maxCars: limits.maxCars,
      maxUsers: limits.maxUsers,
      subscriptionEnd: form.subscriptionEnd || null,
    });
    if (success) {
      await loadData();
      setIsAddModalOpen(false);
      resetForm();
    } else {
      alert('فشل في إضافة العميل - تأكد أن البريد غير مكرر');
    }
  };

  const handleUpdateTenant = async () => {
    if (!editingTenant) return;
    const limits = PLAN_LIMITS[form.subscriptionPlan];
    const success = await updateTenant(editingTenant.id, {
      name: form.name,
      ownerName: form.ownerName,
      phone: form.phone,
      subscriptionPlan: form.subscriptionPlan,
      subscriptionEnd: form.subscriptionEnd || null,
      maxCars: limits.maxCars,
      maxUsers: limits.maxUsers,
      notes: form.notes,
      isActive: editingTenant.isActive,
    });
    if (success) {
      await loadData();
      setEditingTenant(null);
      resetForm();
    }
  };

  const handleToggle = async (id: string, current: boolean) => {
    await toggleTenantActive(id, !current);
    await loadData();
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`⚠️ هل أنت متأكد من حذف "${name}" وجميع بياناته نهائياً؟`)) return;
    if (!confirm('تأكيد نهائي: سيتم حذف جميع السيارات والعقود والسجلات. لا يمكن التراجع!')) return;
    await deleteTenant(id);
    await loadData();
  };

  const handleExpandTenant = async (id: string) => {
    if (expandedTenant === id) {
      setExpandedTenant(null);
      return;
    }
    setExpandedTenant(id);
    const users = await loadTenantUsers(id);
    setTenantUsers(users);
  };

  const handleAddUser = async () => {
    if (!expandedTenant || !userForm.email || !userForm.name) return;
    const success = await addTenantUser(expandedTenant, userForm.email, userForm.password, userForm.name);
    if (success) {
      const users = await loadTenantUsers(expandedTenant);
      setTenantUsers(users);
      setIsAddUserOpen(false);
      setUserForm({ email: '', name: '', password: '123456' });
    } else {
      alert('فشل إضافة المستخدم - البريد قد يكون مكرر');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('حذف هذا المستخدم؟')) return;
    await deleteTenantUser(userId);
    if (expandedTenant) {
      const users = await loadTenantUsers(expandedTenant);
      setTenantUsers(users);
    }
  };

  const openEditModal = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setForm({
      name: tenant.name,
      ownerName: tenant.ownerName,
      email: tenant.email,
      phone: tenant.phone,
      subscriptionPlan: tenant.subscriptionPlan,
      subscriptionEnd: tenant.subscriptionEnd || '',
      maxCars: tenant.maxCars,
      maxUsers: tenant.maxUsers,
      notes: tenant.notes,
      adminPassword: '',
    });
  };

  // Filter tenants
  const filteredTenants = tenants.filter(t => {
    const matchSearch = !search || t.name.includes(search) || t.email.includes(search) || t.ownerName.includes(search);
    const matchPlan = filterPlan === 'all' || t.subscriptionPlan === filterPlan;
    const matchStatus = filterStatus === 'all' || (filterStatus === 'active' ? t.isActive : !t.isActive);
    return matchSearch && matchPlan && matchStatus;
  });

  const isExpired = (endDate: string | null) => {
    if (!endDate) return false;
    return new Date(endDate) < new Date();
  };

  const daysLeft = (endDate: string | null) => {
    if (!endDate) return '∞';
    const diff = Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff < 0 ? 'منتهي' : `${diff} يوم`;
  };

  // ========== MASTER PASSWORD SCREEN ==========
  if (!isVerified) {
    return (
      <div className="space-y-8 animate-in fade-in duration-700">
        <div className="relative min-h-[80vh] flex items-center justify-center">
          <div className="absolute inset-0 bg-gradient-to-br from-gold-500/5 to-gold-500/10 rounded-3xl"></div>
          <div className="relative z-10 bg-black-800 border border-gold-500/30 rounded-2xl p-12 max-w-md w-full">
            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-gold-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Crown className="text-gold-500" size={40} />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Super Admin</h2>
              <p className="text-gray-400 text-sm">لوحة إدارة العملاء والاشتراكات</p>
            </div>
            <div className="space-y-4">
              <input
                type="password"
                value={masterPassword}
                onChange={(e) => setMasterPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleVerifyPassword()}
                className="w-full bg-black-900 border border-gold-500/30 rounded-lg p-3 text-white focus:border-gold-500 outline-none"
                placeholder="كلمة مرور الماستر"
              />
              <button onClick={handleVerifyPassword} className="w-full bg-gold-500 hover:bg-gold-600 text-black-900 font-bold py-3 rounded-lg transition-all">
                دخول
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ========== MAIN DASHBOARD ==========
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-gradient-to-br from-gold-500 to-yellow-600 rounded-xl shadow-lg">
            <Crown size={32} className="text-black-900" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">إدارة العملاء والاشتراكات</h1>
            <p className="text-gold-500/80 text-xs uppercase tracking-widest font-bold">SUPER ADMIN PANEL</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={loadData} className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-white text-sm transition-all">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> تحديث
          </button>
          <button onClick={() => { resetForm(); setIsAddModalOpen(true); }} className="flex items-center gap-2 px-4 py-2 bg-gold-500 hover:bg-gold-600 text-black-900 font-bold rounded-lg transition-all">
            <Plus size={16} /> إضافة عميل جديد
          </button>
        </div>
      </header>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'العملاء', value: stats.total_tenants || 0, icon: <Building2 size={20} />, bg: 'bg-yellow-500/10', txt: 'text-yellow-500' },
            { label: 'نشط', value: stats.active_tenants || 0, icon: <ToggleRight size={20} />, bg: 'bg-green-500/10', txt: 'text-green-500' },
            { label: 'المستخدمين', value: stats.total_users || 0, icon: <Users size={20} />, bg: 'bg-blue-500/10', txt: 'text-blue-500' },
            { label: 'السيارات', value: stats.total_cars || 0, icon: <Car size={20} />, bg: 'bg-purple-500/10', txt: 'text-purple-500' },
            { label: 'عقود حالية', value: stats.active_rentals || 0, icon: <Key size={20} />, bg: 'bg-orange-500/10', txt: 'text-orange-500' },
            { label: 'الإيرادات', value: `${Number(stats.total_revenue || 0).toLocaleString()}`, icon: <DollarSign size={20} />, bg: 'bg-emerald-500/10', txt: 'text-emerald-500' },
          ].map((s, i) => (
            <div key={i} className="bg-black-800 p-4 rounded-xl border border-white/5 hover:border-gold-500/30 transition-all">
              <div className={`p-2 ${s.bg} rounded-lg ${s.txt} w-fit mb-2`}>{s.icon}</div>
              <p className="text-gray-500 text-[10px] font-bold uppercase">{s.label}</p>
              <p className="text-xl font-bold text-white">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full bg-black-800 border border-white/10 rounded-lg pr-10 pl-4 py-2.5 text-white text-sm focus:border-gold-500 outline-none"
            placeholder="بحث بالاسم أو البريد..."
          />
        </div>
        <select value={filterPlan} onChange={e => setFilterPlan(e.target.value)} className="bg-black-800 border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm focus:border-gold-500 outline-none">
          <option value="all">جميع الخطط</option>
          <option value="basic">أساسي</option>
          <option value="pro">احترافي</option>
          <option value="enterprise">مؤسسي</option>
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="bg-black-800 border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm focus:border-gold-500 outline-none">
          <option value="all">جميع الحالات</option>
          <option value="active">نشط</option>
          <option value="inactive">موقف</option>
        </select>
      </div>

      {/* Tenants List */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-10 h-10 border-4 border-gold-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : filteredTenants.length === 0 ? (
        <div className="text-center py-20">
          <Building2 size={48} className="text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400 text-lg">لا يوجد عملاء بعد</p>
          <p className="text-gray-600 text-sm mt-2">اضغط "إضافة عميل جديد" لبدء البيع</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTenants.map(tenant => (
            <div key={tenant.id} className={`bg-black-800 rounded-xl border transition-all ${
              !tenant.isActive ? 'border-red-500/30 opacity-70' : isExpired(tenant.subscriptionEnd) ? 'border-yellow-500/30' : 'border-white/5 hover:border-gold-500/30'
            }`}>
              {/* Tenant Row */}
              <div className="p-4 md:p-5 flex flex-col md:flex-row items-start md:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="text-white font-bold text-lg truncate">{tenant.name}</h3>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      tenant.subscriptionPlan === 'enterprise' ? 'bg-purple-500/20 text-purple-400' :
                      tenant.subscriptionPlan === 'pro' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {PLAN_LIMITS[tenant.subscriptionPlan].label}
                    </span>
                    {!tenant.isActive && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 font-bold">موقف</span>}
                    {isExpired(tenant.subscriptionEnd) && tenant.isActive && <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-400 font-bold">منتهي</span>}
                  </div>
                  <p className="text-gray-400 text-sm">{tenant.ownerName} - {tenant.email}</p>
                  {tenant.phone && <p className="text-gray-500 text-xs mt-0.5">{tenant.phone}</p>}
                </div>

                <div className="flex gap-4 text-center">
                  <div><p className="text-white font-bold">{tenant.carsCount || 0}</p><p className="text-gray-500 text-[10px]">سيارة</p></div>
                  <div><p className="text-white font-bold">{tenant.usersCount || 0}</p><p className="text-gray-500 text-[10px]">مستخدم</p></div>
                  <div><p className="text-white font-bold">{tenant.rentalsCount || 0}</p><p className="text-gray-500 text-[10px]">عقد</p></div>
                  <div>
                    <p className={`font-bold ${isExpired(tenant.subscriptionEnd) ? 'text-red-400' : 'text-green-400'}`}>{daysLeft(tenant.subscriptionEnd)}</p>
                    <p className="text-gray-500 text-[10px]">متبقي</p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button onClick={() => handleExpandTenant(tenant.id)} className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-400 hover:text-white" title="التفاصيل">
                    {expandedTenant === tenant.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  <button onClick={() => openEditModal(tenant)} className="p-2 hover:bg-blue-500/10 rounded-lg transition-colors text-blue-400" title="تعديل">
                    <Edit3 size={18} />
                  </button>
                  <button onClick={() => handleToggle(tenant.id, tenant.isActive)} className="p-2 hover:bg-yellow-500/10 rounded-lg transition-colors" title={tenant.isActive ? 'إيقاف' : 'تفعيل'}>
                    {tenant.isActive ? <ToggleRight size={18} className="text-green-400" /> : <ToggleLeft size={18} className="text-red-400" />}
                  </button>
                  <button onClick={() => handleDelete(tenant.id, tenant.name)} className="p-2 hover:bg-red-500/10 rounded-lg transition-colors text-red-400" title="حذف">
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>

              {/* Expanded Details */}
              {expandedTenant === tenant.id && (
                <div className="border-t border-white/5 p-4 md:p-5 bg-black-900/50">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="text-white font-bold flex items-center gap-2">
                      <Users size={16} className="text-gold-500" /> مستخدمو هذا العميل
                    </h4>
                    <button onClick={() => { setUserForm({ email: '', name: '', password: '123456' }); setIsAddUserOpen(true); }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-gold-500/10 hover:bg-gold-500/20 text-gold-500 rounded-lg text-xs font-bold transition-all">
                      <Plus size={14} /> إضافة مستخدم
                    </button>
                  </div>

                  {tenantUsers.length === 0 ? (
                    <p className="text-gray-500 text-sm text-center py-4">لا يوجد مستخدمين</p>
                  ) : (
                    <div className="space-y-2">
                      {tenantUsers.map(user => (
                        <div key={user.id} className="flex items-center justify-between bg-black-800 p-3 rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${user.role === 'admin' ? 'bg-gold-500/20 text-gold-500' : 'bg-blue-500/20 text-blue-400'}`}>
                              {user.role === 'admin' ? <Shield size={14} /> : <Users size={14} />}
                            </div>
                            <div>
                              <p className="text-white text-sm font-bold">{user.displayName}</p>
                              <p className="text-gray-500 text-xs">{user.email} - {user.role === 'admin' ? 'مدير' : 'مستخدم'}</p>
                            </div>
                          </div>
                          {user.role !== 'admin' && (
                            <button onClick={() => handleDeleteUser(user.id)} className="p-1.5 hover:bg-red-500/10 rounded text-red-400">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {tenant.notes && (
                    <div className="mt-4 p-3 bg-black-800 rounded-lg">
                      <p className="text-gray-500 text-xs mb-1">ملاحظات</p>
                      <p className="text-gray-300 text-sm">{tenant.notes}</p>
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div className="bg-black-800 p-3 rounded-lg">
                      <p className="text-gray-500 text-xs">الخطة</p>
                      <p className="text-white font-bold">{PLAN_LIMITS[tenant.subscriptionPlan].label}</p>
                    </div>
                    <div className="bg-black-800 p-3 rounded-lg">
                      <p className="text-gray-500 text-xs">الحد الأقصى سيارات</p>
                      <p className="text-white font-bold">{tenant.maxCars}</p>
                    </div>
                    <div className="bg-black-800 p-3 rounded-lg">
                      <p className="text-gray-500 text-xs">الحد الأقصى مستخدمين</p>
                      <p className="text-white font-bold">{tenant.maxUsers}</p>
                    </div>
                    <div className="bg-black-800 p-3 rounded-lg">
                      <p className="text-gray-500 text-xs">تاريخ الانتهاء</p>
                      <p className={`font-bold ${isExpired(tenant.subscriptionEnd) ? 'text-red-400' : 'text-green-400'}`}>
                        {tenant.subscriptionEnd ? new Date(tenant.subscriptionEnd).toLocaleDateString('ar-JO') : 'غير محدد'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ====== ADD / EDIT TENANT MODAL ====== */}
      <Modal isOpen={isAddModalOpen || !!editingTenant} onClose={() => { setIsAddModalOpen(false); setEditingTenant(null); resetForm(); }}>
        <div className="p-6 max-w-lg mx-auto">
          <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
            <div className="w-1.5 h-8 bg-gold-500 rounded-full"></div>
            {editingTenant ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}
          </h2>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-gray-400 text-xs mb-1 block">اسم الشركة / المكتب *</label>
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none"
                  placeholder="مكتب الأندلس لتأجير السيارات" />
              </div>
              <div>
                <label className="text-gray-400 text-xs mb-1 block">اسم المالك *</label>
                <input value={form.ownerName} onChange={e => setForm({ ...form, ownerName: e.target.value })}
                  className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none"
                  placeholder="أحمد محمد" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-gray-400 text-xs mb-1 block">البريد الإلكتروني * (لتسجيل الدخول)</label>
                <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                  disabled={!!editingTenant}
                  className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none disabled:opacity-50"
                  placeholder="info@company.com" />
              </div>
              <div>
                <label className="text-gray-400 text-xs mb-1 block">رقم الهاتف</label>
                <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}
                  className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none"
                  placeholder="0791234567" />
              </div>
            </div>

            {!editingTenant && (
              <div>
                <label className="text-gray-400 text-xs mb-1 block">كلمة المرور الأولية</label>
                <input value={form.adminPassword} onChange={e => setForm({ ...form, adminPassword: e.target.value })}
                  className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none"
                  placeholder="123456" />
              </div>
            )}

            {/* Plan Selection */}
            <div>
              <label className="text-gray-400 text-xs mb-2 block">خطة الاشتراك</label>
              <div className="grid grid-cols-3 gap-3">
                {(Object.keys(PLAN_LIMITS) as SubscriptionPlan[]).map(plan => (
                  <button key={plan}
                    onClick={() => setForm({ ...form, subscriptionPlan: plan, maxCars: PLAN_LIMITS[plan].maxCars, maxUsers: PLAN_LIMITS[plan].maxUsers })}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      form.subscriptionPlan === plan ? 'border-gold-500 bg-gold-500/10' : 'border-white/10 hover:border-white/20'
                    }`}>
                    <p className="text-white font-bold text-sm">{PLAN_LIMITS[plan].label}</p>
                    <p className="text-gold-500 text-xs mt-1">{PLAN_LIMITS[plan].price}</p>
                    <p className="text-gray-500 text-[10px] mt-1">{PLAN_LIMITS[plan].maxCars} سيارة - {PLAN_LIMITS[plan].maxUsers} مستخدم</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-gray-400 text-xs mb-1 block">تاريخ انتهاء الاشتراك</label>
              <input type="date" value={form.subscriptionEnd} onChange={e => setForm({ ...form, subscriptionEnd: e.target.value })}
                className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none" />
            </div>

            <div>
              <label className="text-gray-400 text-xs mb-1 block">ملاحظات</label>
              <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none h-20 resize-none"
                placeholder="ملاحظات إضافية..." />
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={editingTenant ? handleUpdateTenant : handleAddTenant}
                className="flex-1 bg-gold-500 hover:bg-gold-600 text-black-900 font-bold py-3 rounded-lg transition-all">
                {editingTenant ? 'حفظ التعديلات' : 'إضافة العميل'}
              </button>
              <button onClick={() => { setIsAddModalOpen(false); setEditingTenant(null); resetForm(); }}
                className="px-6 bg-white/5 hover:bg-white/10 text-white py-3 rounded-lg transition-all">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* ====== ADD USER MODAL ====== */}
      <Modal isOpen={isAddUserOpen} onClose={() => setIsAddUserOpen(false)}>
        <div className="p-6 max-w-sm mx-auto">
          <h2 className="text-lg font-bold text-white mb-4">إضافة مستخدم</h2>
          <div className="space-y-3">
            <input value={userForm.name} onChange={e => setUserForm({ ...userForm, name: e.target.value })}
              className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none" placeholder="الاسم" />
            <input value={userForm.email} onChange={e => setUserForm({ ...userForm, email: e.target.value })}
              className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none" placeholder="البريد الإلكتروني" />
            <input value={userForm.password} onChange={e => setUserForm({ ...userForm, password: e.target.value })}
              className="w-full bg-black-900 border border-white/10 rounded-lg p-2.5 text-white text-sm focus:border-gold-500 outline-none" placeholder="كلمة المرور" />
            <div className="flex gap-3">
              <button onClick={handleAddUser} className="flex-1 bg-gold-500 hover:bg-gold-600 text-black-900 font-bold py-2.5 rounded-lg transition-all text-sm">إضافة</button>
              <button onClick={() => setIsAddUserOpen(false)} className="px-4 bg-white/5 hover:bg-white/10 text-white py-2.5 rounded-lg transition-all text-sm">إلغاء</button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SuperAdmin;

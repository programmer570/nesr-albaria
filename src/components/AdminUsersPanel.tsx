import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Search,
  Crown,
  RefreshCw,
  UserPlus,
  CalendarDays,
  Loader2,
} from 'lucide-react';
import type { RegisteredStoreUser, StoreOwner } from '../types';
import {
  addStoreOwner,
  fetchStoreUserStats,
  formatCairoDateTimeAr,
  getCairoDateParts,
  listStoreOwners,
} from '../lib/storeData';

interface AdminUsersPanelProps {
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
  onGoToOwners: () => void;
}

export const AdminUsersPanel: React.FC<AdminUsersPanelProps> = ({
  onToast,
  onGoToOwners,
}) => {
  const [users, setUsers] = useState<RegisteredStoreUser[]>([]);
  const [ownersSet, setOwnersSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'all' | 'today' | 'month' | 'owners'>('all');
  const [promotingEmail, setPromotingEmail] = useState<string | null>(null);
  const [counts, setCounts] = useState({ total: 0, today: 0, month: 0 });
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [uRes, oRes] = await Promise.all([
        fetchStoreUserStats(),
        listStoreOwners(),
      ]);
      setUsers(uRes.users);
      if (uRes.stats) {
        setCounts({
          total: uRes.stats.total,
          today: uRes.stats.today,
          month: uRes.stats.month,
        });
      }
      if (uRes.error && uRes.users.length === 0) {
        setErrorMsg('تعذر تحميل قائمة المستخدمين المسجلين من قاعدة البيانات.');
      }
      const nextOwners = new Set<string>();
      if (!oRes.error && Array.isArray(oRes.data)) {
        (oRes.data as StoreOwner[]).forEach((o) => {
          if (o.email) nextOwners.add(String(o.email).trim().toLowerCase());
        });
      }
      setOwnersSet(nextOwners);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const nowC = getCairoDateParts(new Date().toISOString());
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const em = String(u.email || '').trim().toLowerCase();
      if (scope === 'owners' && !ownersSet.has(em)) return false;
      if (scope === 'today' || scope === 'month') {
        const c = getCairoDateParts(u.created_at);
        if (!c || !nowC) return false;
        if (scope === 'today' && c.day !== nowC.day) return false;
        if (scope === 'month' && c.month !== nowC.month) return false;
      }
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        em.includes(q)
      );
    });
  }, [users, ownersSet, scope, search]);

  const handlePromote = async (u: RegisteredStoreUser) => {
    const em = String(u.email || '').trim().toLowerCase();
    const nm = String(u.name || '').trim() || em.split('@')[0] || 'مالك';
    if (!em) return;
    setPromotingEmail(em);
    try {
      const { error } = await addStoreOwner(em, nm);
      if (error) {
        onToast('error', error.message || 'تعذر تعيين المستخدم كمالك');
        return;
      }
      setOwnersSet((prev) => new Set(prev).add(em));
      onToast('success', `تم تعيين "${nm}" كمالك مشارك بكامل الصلاحيات`);
    } finally {
      setPromotingEmail(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* KPI Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { id: 'all' as const, label: 'إجمالي المسجّلين', value: counts.total, icon: Users, accent: 'text-blue-700 dark:text-blue-400' },
          { id: 'today' as const, label: 'مسجّلون اليوم', value: counts.today, icon: UserPlus, accent: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'month' as const, label: 'مسجّلون هذا الشهر', value: counts.month, icon: CalendarDays, accent: 'text-indigo-600 dark:text-indigo-400' },
          { id: 'owners' as const, label: 'المُلّاك المعتمدون', value: ownersSet.size, icon: Crown, accent: 'text-amber-600 dark:text-amber-400' },
        ].map((card) => {
          const Icon = card.icon;
          const active = scope === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setScope(card.id)}
              className={`p-5 rounded-2xl border text-right transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-blue-500/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium ${active ? 'text-slate-200' : 'text-slate-500'}`}>
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${active ? 'text-white' : card.accent}`} />
              </div>
              <div className="font-mono font-bold text-3xl mt-2 tabular-nums">
                {card.value.toLocaleString('ar-EG')}
              </div>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو البريد الإلكتروني..."
            className="w-full h-10 pr-10 pl-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={onGoToOwners}
          className="h-10 px-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <Crown className="w-4 h-4" />
          إدارة المُلّاك والصلاحيات
        </button>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          تحديث القائمة
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* Users Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span className="font-bold text-slate-800 dark:text-slate-200">
            قائمة الحسابات المسجّلة ({filtered.length} / {users.length})
          </span>
          <span>مرتبة من الأحدث بتوقيت القاهرة</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">جاري تحميل المستخدمين...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">لا توجد حسابات مطابقة للبحث أو الفلتر.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">المستخدم</th>
                  <th className="py-3 px-4 font-semibold">البريد الإلكتروني</th>
                  <th className="py-3 px-4 font-semibold">تاريخ التسجيل</th>
                  <th className="py-3 px-4 font-semibold">الصلاحية</th>
                  <th className="py-3 px-4 font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((u) => {
                  const em = String(u.email || '').trim().toLowerCase();
                  const nm = String(u.name || '').trim() || em.split('@')[0] || 'مستخدم';
                  const isOwn = ownersSet.has(em);
                  const busy = promotingEmail === em;
                  return (
                    <tr key={u.id || em} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center shrink-0">
                            {nm.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[200px]">
                            {nm}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300" dir="ltr">
                        <div className="text-right">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatCairoDateTimeAr(u.created_at)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isOwn ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                            <Crown className="w-3.5 h-3.5" />
                            مالك معتمد
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">عميل مسجل</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {!isOwn && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePromote(u)}
                            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crown className="w-3.5 h-3.5" />}
                            تعيين كمالك
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

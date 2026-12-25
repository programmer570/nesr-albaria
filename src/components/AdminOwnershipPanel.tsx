import React, { useEffect, useMemo, useState } from 'react';
import {
  Crown,
  UserPlus,
  Users,
  Trash2,
  Search,
  X,
  RotateCcw,
  ShieldAlert,
  Check,
  Loader2,
  Lock,
} from 'lucide-react';
import type { FormerOwner, RegisteredStoreUser, StoreOwner } from '../types';
import { formatDateAr } from '../lib/supabase';
import {
  addStoreOwner,
  fetchSiteSettingJson,
  listRegisteredStoreUsers,
  listStoreOwners,
  removeStoreOwner,
  upsertSiteSetting,
} from '../lib/storeData';

interface AdminOwnershipPanelProps {
  currentEmail?: string | null;
  currentUserName?: string | null;
  userRole: 'owner' | 'customer' | 'guest';
  onRequestAuth: () => void;
  onSelfRemoved: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const FORMER_OWNERS_KEY = 'former_owners_v2';
const MAX_OWNERS = 200;

function formatOwnerRpcErr(err: unknown): string {
  const msg = String((err as { message?: string })?.message || '');
  const code = String((err as { code?: string })?.code || '');
  if (/Could not find|does not exist|PGRST202/i.test(msg + code)) {
    return 'دوال إدارة المُلّاك غير مفعّلة على قاعدة البيانات الحالية بعد.';
  }
  return msg || 'تعذر تنفيذ العملية حالياً.';
}

export const AdminOwnershipPanel: React.FC<AdminOwnershipPanelProps> = ({
  currentEmail,
  currentUserName,
  userRole,
  onRequestAuth,
  onSelfRemoved,
  onToast,
}) => {
  const [owners, setOwners] = useState<StoreOwner[]>([]);
  const [formerOwners, setFormerOwners] = useState<FormerOwner[]>([]);
  const [loading, setLoading] = useState(false);
  const [rpcError, setRpcError] = useState('');
  const [search, setSearch] = useState('');

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredStoreUser[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [selectedEmails, setSelectedEmails] = useState<Map<string, string>>(new Map());
  const [pickerError, setPickerError] = useState('');

  const [confirmRemove, setConfirmRemove] = useState<StoreOwner | null>(null);

  const me = (currentEmail || '').trim().toLowerCase();
  const actorLabel = currentUserName || (me ? me.split('@')[0] : 'مالك');

  const loadAll = async () => {
    setLoading(true);
    setRpcError('');
    try {
      const [ownRes, former] = await Promise.all([
        listStoreOwners(),
        fetchSiteSettingJson<FormerOwner[]>(FORMER_OWNERS_KEY, []),
      ]);
      setFormerOwners(Array.isArray(former) ? former : []);
      if (ownRes.error) {
        if (userRole === 'owner') {
          setRpcError(formatOwnerRpcErr(ownRes.error));
        }
        setOwners([]);
      } else {
        setOwners(Array.isArray(ownRes.data) ? (ownRes.data as StoreOwner[]) : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userRole === 'owner') {
      loadAll();
    }
  }, [userRole]);

  const activeSet = useMemo(
    () => new Set(owners.map((o) => String(o.email || '').toLowerCase())),
    [owners],
  );

  const filteredOwners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return owners.filter(
      (o) =>
        !q ||
        String(o.email || '').toLowerCase().includes(q) ||
        String(o.name || '').toLowerCase().includes(q),
    );
  }, [owners, search]);

  const cleanFormer = useMemo(() => {
    const q = search.trim().toLowerCase();
    return formerOwners
      .filter((f) => {
        const em = String(f.email || '').toLowerCase();
        return em && !activeSet.has(em);
      })
      .filter(
        (f) =>
          !q ||
          String(f.email || '').toLowerCase().includes(q) ||
          String(f.name || '').toLowerCase().includes(q),
      );
  }, [formerOwners, activeSet, search]);

  const handleAddOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userRole !== 'owner') {
      onToast('info', 'سجّل دخول المالك أولاً لتعيين ملاك جدد بكامل الصلاحيات');
      return;
    }
    const nm = newName.trim();
    const em = newEmail.trim().toLowerCase();
    if (!nm) {
      onToast('error', 'اكتب اسم المالك الجديد');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(em)) {
      onToast('error', 'اكتب بريداً إلكترونياً صحيحاً');
      return;
    }
    if (owners.length >= MAX_OWNERS) {
      onToast('error', `وصلت للحد الأقصى (${MAX_OWNERS} مالك)`);
      return;
    }
    if (activeSet.has(em)) {
      onToast('info', 'هذا البريد مضاف كمالك بالفعل');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await addStoreOwner(em, nm);
      if (error) {
        onToast('error', formatOwnerRpcErr(error));
        return;
      }
      const nextFormer = formerOwners.filter((x) => String(x.email || '').toLowerCase() !== em);
      await upsertSiteSetting(FORMER_OWNERS_KEY, JSON.stringify(nextFormer));
      setNewName('');
      setNewEmail('');
      onToast('success', `تم تعيين ${nm} كمالك مشارك بكامل الصلاحيات`);
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReappoint = async (fo: FormerOwner) => {
    if (userRole !== 'owner') return;
    const em = String(fo.email || '').trim().toLowerCase();
    const nm = fo.name || em.split('@')[0] || 'مالك';
    setSubmitting(true);
    try {
      const { error } = await addStoreOwner(em, nm);
      if (error) {
        onToast('error', formatOwnerRpcErr(error));
        return;
      }
      const nextFormer = formerOwners.filter((x) => String(x.email || '').toLowerCase() !== em);
      await upsertSiteSetting(FORMER_OWNERS_KEY, JSON.stringify(nextFormer));
      onToast('success', `تمت إعادة تعيين ${nm} كمالك بكامل الصلاحيات`);
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const executeRemove = async (target: StoreOwner) => {
    if (owners.length <= 1) {
      onToast('error', 'لازم يفضل مالك واحد على الأقل للمتجر');
      setConfirmRemove(null);
      return;
    }
    const targetEmail = String(target.email || '').trim().toLowerCase();
    const targetName = target.name || targetEmail.split('@')[0];
    const isSelf = targetEmail === me;
    setSubmitting(true);
    try {
      const updatedFormer: FormerOwner[] = [
        {
          email: targetEmail,
          name: targetName,
          removedAt: new Date().toISOString(),
          removedBy: actorLabel,
        },
        ...formerOwners.filter((x) => String(x.email || '').toLowerCase() !== targetEmail),
      ];
      if (isSelf) {
        await upsertSiteSetting(FORMER_OWNERS_KEY, JSON.stringify(updatedFormer));
      }
      const { error } = await removeStoreOwner(targetEmail);
      if (error) {
        onToast('error', formatOwnerRpcErr(error));
        return;
      }
      setConfirmRemove(null);
      if (isSelf) {
        onToast('info', 'تمت إزالتك من قائمة ملاك المتجر');
        onSelfRemoved();
        return;
      }
      await upsertSiteSetting(FORMER_OWNERS_KEY, JSON.stringify(updatedFormer));
      onToast('success', `تمت إزالة ${targetName} من قائمة المُلّاك`);
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const openPicker = async () => {
    if (userRole !== 'owner') {
      onRequestAuth();
      return;
    }
    setPickerOpen(true);
    setSelectedEmails(new Map());
    setPickerSearch('');
    setPickerError('');
    setLoadingUsers(true);
    try {
      const { data, error } = await listRegisteredStoreUsers();
      if (error) {
        setPickerError('تعذر تحميل قائمة المسجلين — تأكد من تفعيل دالة store_users_list في Supabase.');
        setRegisteredUsers([]);
      } else {
        setRegisteredUsers(Array.isArray(data) ? (data as RegisteredStoreUser[]) : []);
      }
    } finally {
      setLoadingUsers(false);
    }
  };

  const filteredRegistered = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return registeredUsers.filter((u) => {
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q)
      );
    });
  }, [registeredUsers, pickerSearch]);

  const handleAssignPicked = async () => {
    if (selectedEmails.size === 0) return;
    setSubmitting(true);
    let okCount = 0;
    const added: string[] = [];
    try {
      for (const [em, nm] of selectedEmails.entries()) {
        const { error } = await addStoreOwner(em, nm);
        if (!error) {
          okCount += 1;
          added.push(em);
        }
      }
      if (added.length) {
        const addedSet = new Set(added);
        const nextFormer = formerOwners.filter(
          (f) => !addedSet.has(String(f.email || '').toLowerCase()),
        );
        await upsertSiteSetting(FORMER_OWNERS_KEY, JSON.stringify(nextFormer));
      }
      setPickerOpen(false);
      if (okCount > 0) {
        onToast(
          'success',
          okCount === 1
            ? 'تم تعيين المالك الجديد بكامل الصلاحيات'
            : `تم تعيين ${okCount} ملاك جدد بكامل الصلاحيات`,
        );
        await loadAll();
      } else {
        onToast('error', 'تعذر تعيين الحسابات المحددة');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (userRole !== 'owner') {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            قسم إدارة المُلّاك والصلاحيات محمي
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            سجّل دخولك بحساب مالك لإضافة ملاك مشاركين بكامل الصلاحيات المساوية (بما فيها إضافة أو إزالة أي مالك آخر).
          </p>
        </div>
        <button
          type="button"
          onClick={onRequestAuth}
          className="h-11 px-6 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 text-white text-sm font-semibold cursor-pointer"
        >
          تسجيل دخول المالك
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Equal Permissions Explainer */}
      <div className="p-5 rounded-2xl bg-gradient-to-l from-slate-950 via-slate-900 to-blue-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/20 text-amber-300 border border-amber-300/30 flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base">
              إدارة المُلّاك المشاركين (صلاحيات كاملة متساوية)
            </h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed max-w-2xl">
              كل مالك تتم إضافته يمتلك **نفس صلاحياتك الكاملة 100%**: إدارة المنتجات والطلبات، تبديل وضع المتجر والمعرض، وتعيين أو إزالة أي مالك آخر (حتى المالك الأصلي) بشرط بقاء مالك واحد على الأقل.
            </p>
          </div>
        </div>
        <div className="shrink-0 text-center px-4 py-2 rounded-xl bg-white/10 border border-white/15">
          <div className="font-mono font-bold text-2xl tabular-nums">{owners.length}</div>
          <div className="text-[11px] text-slate-300">مالك نشط</div>
        </div>
      </div>

      {/* Add Co-Owner Card */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            تعيين مالك جديد
          </h3>
          <button
            type="button"
            onClick={openPicker}
            className="h-9 px-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            اختيار من المسجلين في المتجر
          </button>
        </div>

        <form onSubmit={handleAddOwner} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="اسم المالك الجديد (مثال: أحمد محمد)"
            className="sm:col-span-4 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <input
            type="email"
            dir="ltr"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="new-owner@example.com"
            className="sm:col-span-5 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-right"
          />
          <button
            type="submit"
            disabled={submitting}
            className="sm:col-span-3 h-11 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
            تعيين كمالك
          </button>
        </form>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث بالاسم أو البريد الإلكتروني..."
          className="w-full h-10 pr-10 pl-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
        />
      </div>

      {rpcError && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
          {rpcError}
        </div>
      )}

      {/* Current Owners List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-500" />
            المُلّاك الحاليون ({filteredOwners.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">جاري تحميل قائمة المُلّاك...</div>
        ) : filteredOwners.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">لا يوجد ملاك مطابقون للبحث.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredOwners.map((o) => {
              const em = String(o.email || '').toLowerCase();
              const isSelf = em === me;
              const displayName = o.name || em.split('@')[0];
              return (
                <div
                  key={em}
                  className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                      <Crown className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                          {displayName}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            isSelf
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          }`}
                        >
                          {isSelf ? 'أنت · صلاحية كاملة' : 'مالك مشارك · صلاحية كاملة'}
                        </span>
                      </div>
                      <div dir="ltr" className="text-xs font-mono text-slate-500 text-right truncate mt-0.5">
                        {o.email}
                      </div>
                    </div>
                  </div>

                  {owners.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setConfirmRemove(o)}
                      title={isSelf ? 'إزالة نفسي من الملكية' : 'إزالة المالك'}
                      className="h-9 px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {isSelf ? 'إزالة نفسي' : 'إزالة'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Former Owners List */}
      {cleanFormer.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display font-bold text-sm text-slate-700 dark:text-slate-200">
              المُلّاك السابقون ({cleanFormer.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {cleanFormer.map((fo) => (
              <div key={fo.email} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {fo.name || fo.email.split('@')[0]}
                  </div>
                  <div className="text-xs text-slate-500">
                    <span dir="ltr" className="font-mono">{fo.email}</span>
                    {fo.removedAt && ` · أُزيل في ${formatDateAr(fo.removedAt)}`}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleReappoint(fo)}
                  className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  إعادة التعيين كمالك
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Registered Users Picker Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">اختيار مالك من المسجلين</h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <input
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="ابحث بالاسم أو البريد..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {loadingUsers ? (
                <div className="p-10 text-center text-sm text-slate-400">جاري تحميل المستخدمين...</div>
              ) : pickerError ? (
                <div className="p-8 text-center text-xs text-rose-600">{pickerError}</div>
              ) : filteredRegistered.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">لا يوجد مستخدمون مطابقون.</div>
              ) : (
                filteredRegistered.map((u) => {
                  const em = String(u.email || '').toLowerCase();
                  const isOwn = activeSet.has(em);
                  const checked = selectedEmails.has(em);
                  const nm = u.name || em.split('@')[0];
                  return (
                    <button
                      key={em}
                      type="button"
                      disabled={isOwn}
                      onClick={() => {
                        setSelectedEmails((prev) => {
                          const next = new Map(prev);
                          if (next.has(em)) next.delete(em);
                          else next.set(em, nm);
                          return next;
                        });
                      }}
                      className={`w-full px-5 py-3 flex items-center gap-3 text-right transition-colors ${
                        isOwn
                          ? 'opacity-55 cursor-not-allowed'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          isOwn
                            ? 'bg-amber-100 border-amber-300 text-amber-600'
                            : checked
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {isOwn ? <Crown className="w-3 h-3" /> : checked ? <Check className="w-3 h-3" /> : null}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm truncate">{nm}</div>
                        <div dir="ltr" className="text-xs font-mono text-slate-400 text-right truncate">
                          {u.email}
                        </div>
                      </div>
                      {isOwn && <span className="text-[11px] font-semibold text-amber-600">مالك حالي</span>}
                    </button>
                  );
                })
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
              <span className="text-xs text-slate-500">المحدد: {selectedEmails.size}</span>
              <button
                type="button"
                disabled={selectedEmails.size === 0 || submitting}
                onClick={handleAssignPicked}
                className="h-10 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                تعيين المحدد كمالك ({selectedEmails.size})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Removing Owner */}
      {confirmRemove && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmRemove(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {String(confirmRemove.email).toLowerCase() === me
                  ? 'تأكيد إزالة نفسك من الملكية'
                  : 'تأكيد إزالة المالك المشارك'}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {String(confirmRemove.email).toLowerCase() === me
                  ? 'ستفقد صلاحية الدخول إلى لوحة الإدارة فوراً، ويمكن لأي مالك آخر إعادة تعيينك لاحقاً.'
                  : `سيتم سحب صلاحيات الإدارة من "${confirmRemove.name || confirmRemove.email}" فوراً، مع إمكانية إعادة تعيينه لاحقاً من قائمة المُلّاك السابقين.`}
              </p>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRemove(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => executeRemove(confirmRemove)}
                className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'جاري التنفيذ...' : 'نعم، تأكيد الإزالة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

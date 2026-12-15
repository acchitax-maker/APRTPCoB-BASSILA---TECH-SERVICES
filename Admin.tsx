import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Wrench, ShieldAlert, IdCard, CreditCard, FileText, Activity,
  Settings, Search, CheckCircle2, XCircle, PauseCircle, Download, ShieldCheck, UserPlus,
  Receipt, BookUser, PenLine, BarChart3,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { DashLayout, DashboardTiles, StatCard, Spinner, EmptyState, StatusBadge } from '@/components/ui';
import { CarteVisuelle } from '@/components/CarteVisuelle';
import { STATUT_LABELS, STATUT_COLORS, SIGNALEMENT_STATUT_LABELS } from '@/lib/types';
import type {
  Profile, Intervention, Signalement, CartePro, Paiement, ActivityLog,
  Notification, StatutIntervention, SignalementStatut, Deblocage, Contrat,
  InterventionCorrection,
} from '@/lib/types';
import { ARRONDISSEMENTS, STATUTS_INTERVENTION, STATUT_DEBLOCAGE_LABELS, STATUT_DEBLOCAGE_COLORS } from '@/lib/types';
import { formatMoney, formatDate, formatDateTime } from '@/lib/format';

type TechRow = Profile & { interventions_count?: number };

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const isPrincipal = profile?.role === 'admin_principal';
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    if (!profile) return;
    const load = async () => {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(20);
      setNotifications((data as Notification[]) ?? []);
    };
    load();
  }, [profile]);

  return (
    <DashLayout
      title="Administration"
      subtitle={isPrincipal ? 'Contrôle général de la plateforme' : 'Accès limité : consultation, examen et recommandations'}
      notifications={notifications}
      onMarkAllRead={async () => {
        if (!profile) return;
        await supabase.from('notifications').update({ lu: true }).eq('user_id', profile.id).eq('lu', false);
        const { data } = await supabase.from('notifications').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(20);
        setNotifications((data as Notification[]) ?? []);
      }}
      nav={[
        { to: '/admin', label: 'Statistiques', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        { to: '/admin/inscriptions', label: 'Inscriptions', icon: <UserPlus className="h-4 w-4" /> },
        { to: '/admin/annuaire', label: 'Annuaire', icon: <BookUser className="h-4 w-4" /> },
        { to: '/admin/techniciens', label: 'Techniciens', icon: <Users className="h-4 w-4" /> },
        { to: '/admin/interventions', label: 'Interventions', icon: <Wrench className="h-4 w-4" /> },
        { to: '/admin/deblocages', label: 'Déblocages', icon: <ShieldAlert className="h-4 w-4" /> },
        ...(isPrincipal ? [
          { to: '/admin/factures', label: 'Factures', icon: <Receipt className="h-4 w-4" /> },
        ] : []),
        { to: '/admin/signalements', label: 'Signalements', icon: <ShieldAlert className="h-4 w-4" /> },
        ...(isPrincipal ? [
          { to: '/admin/cartes', label: 'Cartes pro', icon: <IdCard className="h-4 w-4" /> },
          { to: '/admin/paiements', label: 'Paiements', icon: <CreditCard className="h-4 w-4" /> },
          { to: '/admin/contrats', label: 'Contrats', icon: <FileText className="h-4 w-4" /> },
          { to: '/admin/journaux', label: 'Journaux', icon: <Activity className="h-4 w-4" /> },
          { to: '/admin/parametres', label: 'Paramètres', icon: <Settings className="h-4 w-4" /> },
        ] : []),
      ]}
    >
      {children}
    </DashLayout>
  );
}

function useGuardPrincipal() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (profile && profile.role !== 'admin_principal') navigate('/admin');
  }, [profile, navigate]);
}

export function AdminStats() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [techs, setTechs] = useState<Profile[]>([]);
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [signalements, setSignalements] = useState<Signalement[]>([]);
  const [cartes, setCartes] = useState<CartePro[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [deblocages, setDeblocages] = useState<Deblocage[]>([]);
  const [contrats, setContrats] = useState<Contrat[]>([]);
  const [filtre, setFiltre] = useState({ debut: '', fin: '', tech: 'tous' });

  useEffect(() => {
    (async () => {
      const [t, i, s, c, p, d, k] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'technicien'),
        supabase.from('interventions').select('*'),
        supabase.from('signalements').select('*'),
        supabase.from('cartes_pro').select('*'),
        supabase.from('paiements').select('*'),
        supabase.from('deblocages').select('*'),
        supabase.from('contrats').select('*'),
      ]);
      setTechs((t.data as Profile[]) ?? []);
      setInterventions((i.data as Intervention[]) ?? []);
      setSignalements((s.data as Signalement[]) ?? []);
      setCartes((c.data as CartePro[]) ?? []);
      setPaiements((p.data as Paiement[]) ?? []);
      setDeblocages((d.data as Deblocage[]) ?? []);
      setContrats((k.data as Contrat[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => {
    return interventions.filter((i) => {
      if (filtre.debut && i.date_depot < filtre.debut) return false;
      if (filtre.fin && i.date_depot > filtre.fin) return false;
      if (filtre.tech !== 'tous' && i.technician_id !== filtre.tech) return false;
      return true;
    });
  }, [interventions, filtre]);

  const stats = useMemo(() => {
    const actifs = techs.filter((t) => t.statut_validation === 'valide').length;
    const enAttente = techs.filter((t) => t.statut_validation === 'en_attente').length;
    const enCours = filtered.filter((i) => !['telephone_retire', 'intervention_annulee'].includes(i.statut)).length;
    const terminees = filtered.filter((i) => ['reparation_terminee', 'disponible_retrait', 'telephone_retire'].includes(i.statut)).length;
    const retires = filtered.filter((i) => i.statut === 'telephone_retire').length;
    const nonRetires = filtered.filter((i) => i.statut === 'disponible_retrait').length;
    return {
      techs: techs.length, actifs, enAttente,
      interventions: filtered.length, enCours, terminees, retires, nonRetires,
      signAttente: signalements.filter((s) => s.statut === 'en_attente').length,
      signValides: signalements.filter((s) => s.statut === 'verifie').length,
      cartes: cartes.length,
      paiements: paiements.filter((p) => p.statut === 'confirme').reduce((s, p) => s + Number(p.montant), 0),
      ateliers: new Set(techs.map((t) => t.nom_atelier).filter(Boolean)).size,
      deblocages: deblocages.length,
      factures: interventions.length + deblocages.length,
      contratsSignes: contrats.filter((c) => c.statut_signature === 'signe').length,
    };
  }, [techs, filtered, signalements, cartes, paiements, deblocages, contrats]);

  const chartData = useMemo(() => {
    const byStatut: Record<string, number> = {};
    const keys = ['nouveau_depot', 'en_diagnostic', 'en_attente_pieces', 'reparation_en_cours', 'reparation_terminee', 'disponible_retrait', 'telephone_retire', 'intervention_annulee'] as const;
    for (const k of keys) byStatut[STATUT_LABELS[k]] = filtered.filter((i) => i.statut === k).length;
    return Object.entries(byStatut).map(([name, value]) => ({ name, value: value as number }));
  }, [filtered]);

  const pieData = useMemo(() => ([
    { name: 'Validés', value: techs.filter((t) => t.statut_validation === 'valide').length },
    { name: 'En attente', value: techs.filter((t) => t.statut_validation === 'en_attente').length },
    { name: 'Refusés/Suspendus', value: techs.filter((t) => ['refuse', 'suspendu'].includes(t.statut_validation)).length },
  ]), [techs]);

  const PIE_COLORS = ['#059669', '#f59e0b', '#ef4444'];

  const parArrondissement = useMemo(() => {
    const rows: Array<{ name: string; Techniciens: number; Interventions: number; Déblocages: number }> = ARRONDISSEMENTS.map((a) => ({
      name: a,
      Techniciens: techs.filter((t) => t.arrondissement === a).length,
      Interventions: interventions.filter((i) => techs.find((t) => t.id === i.technician_id)?.arrondissement === a).length,
      Déblocages: deblocages.filter((d) => techs.find((t) => t.id === d.technician_id)?.arrondissement === a).length,
    }));
    rows.push({ name: 'Non précisé', Techniciens: techs.filter((t) => !t.arrondissement).length, Interventions: interventions.filter((i) => !techs.find((t) => t.id === i.technician_id)?.arrondissement).length, Déblocages: deblocages.filter((d) => !techs.find((t) => t.id === d.technician_id)?.arrondissement).length });
    return rows;
  }, [techs, interventions, deblocages]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <DashboardTiles title="Administration principale" items={[
        { to: '/admin/annuaire', label: 'Annuaire des techniciens', icon: <BookUser className="h-5 w-5" /> },
        { to: '/admin/inscriptions', label: 'Validation des inscriptions', icon: <UserPlus className="h-5 w-5" /> },
        { to: '/admin/interventions', label: 'Suivi des interventions', icon: <Wrench className="h-5 w-5" /> },
        { to: '/admin/deblocages', label: 'Dossiers de déblocage', icon: <ShieldAlert className="h-5 w-5" /> },
        ...(profile?.role === 'admin_principal' ? [
          { to: '/admin/factures', label: 'Factures et corrections', icon: <Receipt className="h-5 w-5" /> },
          { to: '/admin/signer-contrats', label: 'Signer les contrats', icon: <PenLine className="h-5 w-5" /> },
          { to: '/admin/cartes', label: 'Cartes professionnelles', icon: <IdCard className="h-5 w-5" /> },
          { to: '/admin/parametres', label: 'Paramètres', icon: <Settings className="h-5 w-5" /> },
        ] : []),
        { to: '/admin/journaux', label: 'Journaux d’activité', icon: <Activity className="h-5 w-5" /> },
      ]} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Users className="h-5 w-5" />} label="Techniciens" value={stats.techs} />
        <StatCard icon={<ShieldCheck className="h-5 w-5" />} label="Techniciens actifs" value={stats.actifs} tone="blue" />
        <StatCard icon={<Clockish />} label="Inscriptions en attente" value={stats.enAttente} tone="amber" />
        <StatCard icon={<Wrench className="h-5 w-5" />} label="Interventions" value={stats.interventions} />
        <StatCard icon={<Wrench className="h-5 w-5" />} label="Réparations en cours" value={stats.enCours} tone="amber" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Réparations terminées" value={stats.terminees} tone="blue" />
        <StatCard icon={<Packageish />} label="Téléphones non retirés" value={stats.nonRetires} tone="red" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Téléphones retirés" value={stats.retires} tone="slate" />
        <StatCard icon={<ShieldAlert className="h-5 w-5" />} label="Signalements en attente" value={stats.signAttente} tone="red" />
        <StatCard icon={<ShieldCheck className="h-5 w-5" />} label="Signalements validés" value={stats.signValides} tone="blue" />
        <StatCard icon={<IdCard className="h-5 w-5" />} label="Cartes générées" value={stats.cartes} />
        <StatCard icon={<CreditCard className="h-5 w-5" />} label="Paiements reçus" value={formatMoney(stats.paiements)} />
        <StatCard icon={<BookUser className="h-5 w-5" />} label="Ateliers enregistrés" value={stats.ateliers} />
        <StatCard icon={<ShieldAlert className="h-5 w-5" />} label="Déblocages" value={stats.deblocages} tone="amber" />
        <StatCard icon={<Receipt className="h-5 w-5" />} label="Factures générées" value={stats.factures} tone="blue" />
        <StatCard icon={<PenLine className="h-5 w-5" />} label="Contrats signés" value={stats.contratsSignes} tone="slate" />
      </div>

      <div className="card p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label">Du</label>
            <input type="date" className="input" value={filtre.debut} onChange={(e) => setFiltre((f) => ({ ...f, debut: e.target.value }))} />
          </div>
          <div>
            <label className="label">Au</label>
            <input type="date" className="input" value={filtre.fin} onChange={(e) => setFiltre((f) => ({ ...f, fin: e.target.value }))} />
          </div>
          <div className="min-w-48">
            <label className="label">Technicien</label>
            <select className="input" value={filtre.tech} onChange={(e) => setFiltre((f) => ({ ...f, tech: e.target.value }))}>
              <option value="tous">Tous les techniciens</option>
              {techs.map((t) => <option key={t.id} value={t.id}>{t.prenoms} {t.nom}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100"><BarChart3 className="h-5 w-5 text-emerald-600" /> Activités par arrondissement</h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={parArrondissement}>
            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="Techniciens" fill="#059669" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Interventions" fill="#0284c7" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Déblocages" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-4 font-semibold text-slate-800 dark:text-slate-100">Interventions par statut</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chartData}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#059669" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card p-5">
          <h3 className="mb-4 font-semibold text-slate-800 dark:text-slate-100">Techniciens par statut</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={90} label>
                {pieData.map((_, idx) => <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />)}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function Clockish() { return <Activity className="h-5 w-5" />; }
function Packageish() { return <ShieldAlert className="h-5 w-5" />; }

export function AdminInscriptions() {
  const { profile } = useAuth();
  const isPrincipal = profile?.role === 'admin_principal';
  const [rows, setRows] = useState<TechRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [recos, setRecos] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').eq('role', 'technicien').order('created_at', { ascending: false });
    setRows((data as TechRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (id: string, statut: 'valide' | 'refuse' | 'suspendu' | 'en_attente') => {
    if (!isPrincipal) {
      // Admin junior : enregistrer une recommandation
      await supabase.from('notifications').insert({
        user_id: id, titre: 'Recommandation transmise',
        message: `Recommandation d'examen enregistrée : ${statut}. L'administrateur principal décidera.`,
        type: 'info',
      });
    } else {
      await supabase.rpc('admin_set_profile_status', { p_id: id, p_statut: statut });
      await supabase.from('notifications').insert({
        user_id: id,
        titre: statut === 'valide' ? 'Inscription validée' : statut === 'refuse' ? 'Inscription refusée' : 'Compte suspendu',
        message: statut === 'valide' ? 'Votre compte technicien a été validé. Vous pouvez maintenant enregistrer vos interventions.' : `Décision de l'administrateur : ${statut}.`,
        type: statut === 'valide' ? 'success' : 'warning',
      });
    }
    await supabase.rpc('log_activity', { p_action: isPrincipal ? `inscription_${statut}` : 'recommandation_inscription', p_details: id });
    load();
  };

  const filtered = rows.filter((r) =>
    [r.nom, r.prenoms, r.nom_atelier, r.telephone, r.email].join(' ').toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <input className="input sm:max-w-xs" placeholder="Rechercher un technicien..." value={search} onChange={(e) => setSearch(e.target.value)} />
      {filtered.length === 0 ? (
        <EmptyState icon={<UserPlus className="h-12 w-12" />} titre="Aucune inscription" />
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <div key={t.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{t.prenoms} {t.nom}</p>
                    <span className={`badge ${t.statut_validation === 'valide' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : t.statut_validation === 'en_attente' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>
                      {t.statut_validation}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.nom_atelier || 'Atelier non précisé'} · {t.telephone} · {t.email}</p>
                  <p className="text-xs text-slate-400">NPI : {t.npi || '-'} · Inscrit le {formatDate(t.created_at)}</p>
                  {t.documents_url && (
                    <a href={t.documents_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-emerald-600 hover:underline">Voir les documents justificatifs</a>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {isPrincipal ? (
                    <>
                      <button onClick={() => act(t.id, 'valide')} className="btn-primary px-3 py-1.5 text-sm"><CheckCircle2 className="h-4 w-4" /> Valider</button>
                      <button onClick={() => act(t.id, 'refuse')} className="btn-danger px-3 py-1.5 text-sm"><XCircle className="h-4 w-4" /> Refuser</button>
                      {t.statut_validation === 'valide' && (
                        <button onClick={() => act(t.id, 'suspendu')} className="btn-secondary px-3 py-1.5 text-sm"><PauseCircle className="h-4 w-4" /> Suspendre</button>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        className="input sm:w-56"
                        placeholder="Recommandation au principal..."
                        value={recos[t.id] ?? ''}
                        onChange={(e) => setRecos((r) => ({ ...r, [t.id]: e.target.value }))}
                      />
                      <button
                        onClick={async () => {
                          const principal = await supabase.from('profiles').select('id').eq('role', 'admin_principal').limit(1).maybeSingle();
                          if (principal.data) {
                            await supabase.from('notifications').insert({
                              user_id: (principal.data as { id: string }).id,
                              titre: 'Recommandation admin junior',
                              message: `${t.prenoms} ${t.nom} : ${recos[t.id] || 'à examiner'}`,
                              type: 'info',
                            });
                            await supabase.rpc('log_activity', { p_action: 'recommandation', p_details: recos[t.id] || '' });
                          }
                          setRecos((r) => ({ ...r, [t.id]: '' }));
                        }}
                        className="btn-secondary px-3 py-1.5 text-sm"
                      >Transmettre</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminTechniciens() {
  useGuardPrincipal();
  const { profile } = useAuth();
  const isPrincipal = profile?.role === 'admin_principal';
  const [rows, setRows] = useState<TechRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    setRows((data as Profile[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const supprimer = async (t: Profile) => {
    if (!confirm(`Supprimer définitivement le compte de ${t.prenoms} ${t.nom} ? Cette action est irréversible.`)) return;
    await supabase.from('interventions').delete().eq('technician_id', t.id);
    await supabase.from('profiles').delete().eq('id', t.id);
    await supabase.rpc('log_activity', { p_action: 'suppression_technicien', p_details: t.id });
    load();
  };

  const changerRole = async (t: Profile, role: string) => {
    await supabase.rpc('admin_set_profile_role', { p_id: t.id, p_role: role });
    await supabase.rpc('log_activity', { p_action: 'changement_role', p_details: `${t.id} -> ${role}` });
    load();
  };

  const suspendre = async (t: Profile, statut: string) => {
    await supabase.rpc('admin_set_profile_status', { p_id: t.id, p_statut: statut });
    await supabase.from('notifications').insert({ user_id: t.id, titre: 'Statut du compte modifié', message: `Nouveau statut : ${statut}.`, type: 'warning' });
    load();
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {isPrincipal ? 'Gestion complète des comptes, rôles et statuts. Seul l\'administrateur principal peut nommer ou retirer un administrateur.' : 'Consultation des comptes.'}
      </p>
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="table-th">Utilisateur</th><th className="table-th">Contact</th><th className="table-th">Rôle</th>
            <th className="table-th">Statut</th>{isPrincipal && <th className="table-th">Actions</th>}
          </tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                <td className="table-td">
                  <p className="font-medium">{t.prenoms} {t.nom}</p>
                  <p className="text-xs text-slate-400">{t.nom_atelier || '-'}</p>
                </td>
                <td className="table-td text-sm">{t.telephone}<br /><span className="text-xs text-slate-400">{t.email}</span></td>
                <td className="table-td">
                  {isPrincipal ? (
                    <select className="input py-1 text-xs" value={t.role} onChange={(e) => changerRole(t, e.target.value)}>
                      <option value="technicien">Technicien</option>
                      <option value="client">Client</option>
                      <option value="admin_junior">Admin junior</option>
                      <option value="admin_principal">Admin principal</option>
                    </select>
                  ) : t.role}
                </td>
                <td className="table-td">
                  <span className={`badge ${t.statut_validation === 'valide' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : t.statut_validation === 'en_attente' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>
                    {t.statut_validation}
                  </span>
                </td>
                {isPrincipal && (
                  <td className="table-td">
                    <div className="flex flex-wrap gap-1.5">
                      {t.statut_validation === 'valide' ? (
                        <button onClick={() => suspendre(t, 'suspendu')} className="btn-secondary px-2 py-1 text-xs"><PauseCircle className="h-3.5 w-3.5" /> Suspendre</button>
                      ) : (
                        <button onClick={() => suspendre(t, 'valide')} className="btn-primary px-2 py-1 text-xs"><CheckCircle2 className="h-3.5 w-3.5" /> Valider</button>
                      )}
                      <button onClick={() => supprimer(t)} className="btn-danger px-2 py-1 text-xs">Supprimer</button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminInterventions() {
  const [rows, setRows] = useState<Intervention[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('interventions').select('*').order('created_at', { ascending: false });
      setRows((data as Intervention[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const filtered = rows.filter((i) =>
    [i.client_nom, i.tracking_number, i.marque, i.modele, i.client_telephone].join(' ').toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <input className="input sm:max-w-xs" placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)} />
      {filtered.length === 0 ? <EmptyState icon={<Wrench className="h-12 w-12" />} titre="Aucune intervention" /> : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="table-th">N° suivi</th><th className="table-th">Client</th><th className="table-th">Téléphone</th>
              <th className="table-th">Statut</th><th className="table-th">Montant</th>
            </tr></thead>
            <tbody>
              {filtered.map((i) => (
                <tr key={i.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                  <td className="table-td font-mono text-xs">{i.tracking_number}</td>
                  <td className="table-td">{i.client_nom}</td>
                  <td className="table-td">{i.marque} {i.modele}</td>
                  <td className="table-td"><StatusBadge label={STATUT_LABELS[i.statut]} className={STATUT_COLORS[i.statut]} /></td>
                  <td className="table-td">{formatMoney(i.prix_estime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminSignalements() {
  const { profile } = useAuth();
  const isPrincipal = profile?.role === 'admin_principal';
  const [rows, setRows] = useState<Signalement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('signalements').select('*').order('created_at', { ascending: false });
    setRows((data as Signalement[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const changerStatut = async (s: Signalement, statut: SignalementStatut) => {
    if (!isPrincipal) return;
    await supabase.from('signalements').update({ statut }).eq('id', s.id);
    await supabase.rpc('log_activity', { p_action: `signalement_${statut}`, p_details: s.imei });
    load();
  };

  const filtered = rows.filter((s) =>
    [s.declarant_nom, s.imei, s.marque, s.modele].join(' ').toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <input className="input sm:max-w-xs" placeholder="Rechercher par IMEI, nom, marque..." value={search} onChange={(e) => setSearch(e.target.value)} />
      {filtered.length === 0 ? <EmptyState icon={<ShieldAlert className="h-12 w-12" />} titre="Aucun signalement" /> : (
        <div className="space-y-3">
          {filtered.map((s) => (
            <div key={s.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{s.marque} {s.modele}</p>
                    <span className={`badge ${s.statut === 'verifie' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : s.statut === 'en_attente' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                      {SIGNALEMENT_STATUT_LABELS[s.statut]}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">IMEI : {s.imei}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Déclarant : {s.declarant_nom} · {s.declarant_telephone}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{s.description || ''} {s.lieu_perte ? `· Lieu : ${s.lieu_perte}` : ''} {s.date_perte ? `· Le ${formatDate(s.date_perte)}` : ''}</p>
                  {s.justificatif_url && <a href={s.justificatif_url} target="_blank" rel="noreferrer" className="text-xs text-emerald-600 hover:underline">Voir le justificatif</a>}
                </div>
                {isPrincipal && (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => changerStatut(s, 'verifie')} className="btn-primary px-3 py-1.5 text-sm"><CheckCircle2 className="h-4 w-4" /> Valider</button>
                    <button onClick={() => changerStatut(s, 'refuse')} className="btn-danger px-3 py-1.5 text-sm"><XCircle className="h-4 w-4" /> Refuser</button>
                    {s.statut === 'verifie' && (
                      <button onClick={() => changerStatut(s, 'retire')} className="btn-secondary px-3 py-1.5 text-sm">Retirer</button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminCartes() {
  useGuardPrincipal();
  const { profile } = useAuth();
  const isPrincipal = profile?.role === 'admin_principal';
  const [techs, setTechs] = useState<Profile[]>([]);
  const [cartes, setCartes] = useState<CartePro[]>([]);
  const [loading, setLoading] = useState(true);
  const [validite, setValidite] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ carte: CartePro; tech: Profile } | null>(null);

  const load = useCallback(async () => {
    const [t, c] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'technicien').order('created_at', { ascending: false }),
      supabase.from('cartes_pro').select('*').order('created_at', { ascending: false }),
    ]);
    if (t.error) setError('Erreur de chargement des techniciens : ' + t.error.message);
    if (c.error) setError('Erreur de chargement des cartes : ' + c.error.message);
    setTechs(((t.data as Profile[]) ?? []).filter((p) => p.statut_validation === 'valide'));
    setCartes((c.data as CartePro[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const carteActiveDe = (techId: string) => cartes.find((c) => c.technician_id === techId && c.statut === 'active');
  const carteRecenteDe = (techId: string) => cartes.find((c) => c.technician_id === techId);

  const generer = async (t: Profile) => {
    setError('');
    setSuccessMsg('');
    setBusyId(t.id);
    try {
      if (carteActiveDe(t.id)) {
        setError(`${t.prenoms} ${t.nom} possède déjà une carte active. Révoquez-la avant d'en générer une nouvelle.`);
        return;
      }
      const { data: pay, error: payErr } = await supabase
        .from('paiements').select('*')
        .eq('technician_id', t.id).eq('objet', 'carte_pro').eq('statut', 'confirme')
        .limit(1).maybeSingle();
      if (payErr) { setError('Erreur de vérification du paiement : ' + payErr.message); return; }
      if (!pay) {
        setError(`${t.prenoms} ${t.nom} n'a pas de paiement confirmé pour la carte (1 125 FCFA). La carte ne peut pas être générée.`);
        return;
      }
      const { data: carte, error: insertErr } = await supabase
        .from('cartes_pro')
        .insert({ technician_id: t.id, date_validite: validite || null, statut: 'active' })
        .select()
        .maybeSingle();
      if (insertErr || !carte) {
        setError(
          insertErr?.message.includes('idx_cartes_pro_one_active')
            ? 'Ce technicien possède déjà une carte active.'
            : 'Erreur lors de la génération : ' + (insertErr?.message ?? 'inconnue')
        );
        return;
      }
      const newCarte = carte as CartePro;
      // Générer le PDF et le téléverser dans le stockage sécurisé
      try {
        const { generateCartePDF, cartePdfPath } = await import('@/lib/pdf');
        const doc = await generateCartePDF(newCarte, t);
        const blob = doc.output('blob');
        const path = cartePdfPath(t.id, newCarte.identifiant_pro);
        const { error: upErr } = await supabase.storage.from('cartes-pro').upload(path, blob, { contentType: 'application/pdf', upsert: true });
        if (!upErr) {
          await supabase.from('cartes_pro').update({ pdf_path: path }).eq('id', newCarte.id);
          newCarte.pdf_path = path;
        }
      } catch {
        // Le PDF est toujours téléchargeable à la demande même si le stockage échoue
      }
      await supabase.from('notifications').insert({
        user_id: t.id, titre: 'Carte professionnelle disponible',
        message: `Votre carte professionnelle ${newCarte.identifiant_pro} a été générée. Rendez-vous dans "Ma carte" pour la télécharger.`,
        type: 'success',
      });
      await supabase.rpc('log_activity', { p_action: 'generation_carte', p_details: `${newCarte.identifiant_pro} pour ${t.prenoms} ${t.nom}` });
      setSuccessMsg(`Carte ${newCarte.identifiant_pro} générée avec succès pour ${t.prenoms} ${t.nom}.`);
      setPreview({ carte: newCarte, tech: t });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const download = async (carte: CartePro, tech: Profile) => {
    const { generateCartePDF, downloadPDF } = await import('@/lib/pdf');
    const doc = await generateCartePDF(carte, tech);
    downloadPDF(doc, `carte-${carte.identifiant_pro}.pdf`);
  };

  const revoke = async (carte: CartePro) => {
    setError(''); setSuccessMsg('');
    const { error } = await supabase.from('cartes_pro').update({ statut: 'revoquee' }).eq('id', carte.id);
    if (error) { setError('Erreur lors de la révocation : ' + error.message); return; }
    await supabase.rpc('log_activity', { p_action: 'revocation_carte', p_details: carte.identifiant_pro });
    setSuccessMsg(`Carte ${carte.identifiant_pro} révoquée. Elle apparaîtra comme INVALIDE lors d'un scan.`);
    load();
  };

  const renew = async (carte: CartePro) => {
    setError(''); setSuccessMsg('');
    const { error } = await supabase.from('cartes_pro').update({ statut: 'active', date_delivrance: new Date().toISOString().slice(0, 10) }).eq('id', carte.id);
    if (error) { setError('Erreur lors du renouvellement : ' + error.message); return; }
    await supabase.rpc('log_activity', { p_action: 'renouvellement_carte', p_details: carte.identifiant_pro });
    setSuccessMsg(`Carte ${carte.identifiant_pro} renouvelée.`);
    load();
  };

  if (loading) return <Spinner />;

  const nomTech = (id: string) => {
    const t = techs.find((x) => x.id === id);
    return t ? `${t.prenoms} ${t.nom}` : 'Technicien';
  };
  const techDe = (id: string) => techs.find((x) => x.id === id);

  return (
    <div className="space-y-4">
      {!isPrincipal && (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          Consultation seule : seul l'administrateur principal peut générer, révoquer ou renouveler des cartes.
        </div>
      )}
      <div className="card p-4">
        <label className="label">Durée de validité des nouvelles cartes (facultatif - laisser vide = sans expiration)</label>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" className="input sm:max-w-xs" value={validite} onChange={(e) => setValidite(e.target.value)} disabled={!isPrincipal} />
          {validite && <button onClick={() => setValidite('')} className="text-sm text-slate-400 hover:underline">Effacer</button>}
        </div>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
      {successMsg && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{successMsg}</p>}

      <h3 className="font-semibold text-slate-800 dark:text-slate-100">Techniciens validés ({techs.length})</h3>
      {techs.length === 0 ? <EmptyState icon={<IdCard className="h-12 w-12" />} titre="Aucun technicien validé" texte="Validez d'abord les inscriptions depuis l'onglet Inscriptions." /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {techs.map((t) => {
            const active = carteActiveDe(t.id);
            const recente = carteRecenteDe(t.id);
            return (
              <div key={t.id} className="card p-4">
                <div className="flex items-start gap-3">
                  {t.photo_url ? (
                    <img src={t.photo_url} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                      {`${t.prenoms.charAt(0)}${t.nom.charAt(0)}`.toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800 dark:text-slate-100">{t.prenoms} {t.nom}</p>
                    <p className="truncate text-sm text-slate-500 dark:text-slate-400">{t.nom_atelier || 'Atelier non précisé'}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      NPI : <span className="font-mono">{t.npi ? `${t.npi.slice(0, 3)}${'•'.repeat(Math.max(0, (t.npi.length || 0) - 6))}${t.npi.slice(-3)}` : '-'}</span>
                    </p>
                  </div>
                  <span className={`badge shrink-0 ${t.statut_validation === 'valide' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
                    {t.statut_validation === 'valide' ? 'Approuvé' : t.statut_validation}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className={`badge ${active ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : recente ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'}`}>
                    {active ? `Carte active : ${active.identifiant_pro}` : recente ? `Dernière carte : ${recente.statut}` : 'Aucune carte'}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!active && isPrincipal && (
                    <button onClick={() => generer(t)} disabled={busyId === t.id} className="btn-primary px-3 py-1.5 text-sm">
                      {busyId === t.id ? 'Génération...' : 'Générer ma carte professionnelle'}
                    </button>
                  )}
                  {active && (
                    <>
                      <button onClick={() => setPreview({ carte: active, tech: t })} className="btn-secondary px-2 py-1 text-xs">Prévisualiser</button>
                      <button onClick={() => download(active, t)} className="btn-secondary px-2 py-1 text-xs"><Download className="h-3.5 w-3.5" /> PDF</button>
                      {isPrincipal && <button onClick={() => revoke(active)} className="btn-danger px-2 py-1 text-xs">Révoquer</button>}
                    </>
                  )}
                  {isPrincipal && recente && recente.statut !== 'active' && (
                    <button onClick={() => renew(recente)} className="btn-secondary px-2 py-1 text-xs">Renouveler</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <h3 className="mt-6 font-semibold text-slate-800 dark:text-slate-100">Historique des cartes ({cartes.length})</h3>
      {/* Vue tableau (ordinateur) */}
      <div className="card hidden overflow-x-auto sm:block">
        <table className="w-full">
          <thead><tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="table-th">Identifiant</th><th className="table-th">Technicien</th><th className="table-th">Délivrée le</th>
            <th className="table-th">Validité</th><th className="table-th">Statut</th><th className="table-th">Actions</th>
          </tr></thead>
          <tbody>
            {cartes.length === 0 && (
              <tr><td className="table-td text-center text-slate-400" colSpan={6}>Aucune carte générée</td></tr>
            )}
            {cartes.map((c) => {
              const t = techDe(c.technician_id);
              return (
                <tr key={c.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                  <td className="table-td font-mono text-xs">{c.identifiant_pro}</td>
                  <td className="table-td">{nomTech(c.technician_id)}</td>
                  <td className="table-td">{formatDate(c.date_delivrance)}</td>
                  <td className="table-td">{formatDate(c.date_validite)}</td>
                  <td className="table-td">
                    <span className={`badge ${c.statut === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>{c.statut}</span>
                  </td>
                  <td className="table-td">
                    <div className="flex flex-wrap gap-1.5">
                      {t && <button onClick={() => setPreview({ carte: c, tech: t })} className="text-xs text-emerald-600 hover:underline">Aperçu</button>}
                      {t && <button onClick={() => download(c, t)} className="text-xs text-slate-500 hover:underline">PDF</button>}
                      {isPrincipal && c.statut === 'active' && <button onClick={() => revoke(c)} className="text-xs text-red-600 hover:underline">Révoquer</button>}
                      {isPrincipal && c.statut !== 'active' && <button onClick={() => renew(c)} className="text-xs text-slate-500 hover:underline">Renouveler</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Vue cartes (mobile) */}
      <div className="space-y-2 sm:hidden">
        {cartes.length === 0 && <p className="text-center text-sm text-slate-400">Aucune carte générée</p>}
        {cartes.map((c) => {
          const t = techDe(c.technician_id);
          return (
            <div key={c.id} className="card p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">{c.identifiant_pro}</p>
                <span className={`badge ${c.statut === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>{c.statut}</span>
              </div>
              <p className="mt-1 text-sm">{nomTech(c.technician_id)}</p>
              <p className="text-xs text-slate-400">Délivrée le {formatDate(c.date_delivrance)}{c.date_validite ? ` · Valable jusqu'au ${formatDate(c.date_validite)}` : ' · Sans expiration'}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {t && <button onClick={() => setPreview({ carte: c, tech: t })} className="btn-secondary px-2 py-1 text-xs">Aperçu</button>}
                {t && <button onClick={() => download(c, t)} className="btn-secondary px-2 py-1 text-xs">PDF</button>}
                {isPrincipal && c.statut === 'active' && <button onClick={() => revoke(c)} className="btn-danger px-2 py-1 text-xs">Révoquer</button>}
                {isPrincipal && c.statut !== 'active' && <button onClick={() => renew(c)} className="btn-secondary px-2 py-1 text-xs">Renouveler</button>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Aperçu plein écran */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setPreview(null)}>
          <div className="w-full max-w-md animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <CarteVisuelle
              identifiantPro={preview.carte.identifiant_pro}
              statut={preview.carte.statut}
              dateDelivrance={preview.carte.date_delivrance}
              dateValidite={preview.carte.date_validite}
              nom={preview.tech.nom}
              prenoms={preview.tech.prenoms}
              nomAtelier={preview.tech.nom_atelier}
              photoUrl={preview.tech.photo_url}
            />
            <div className="mt-3 flex justify-center gap-2">
              <button onClick={() => download(preview.carte, preview.tech)} className="btn-secondary px-3 py-1.5 text-sm"><Download className="h-4 w-4" /> Télécharger PDF</button>
              <button onClick={() => setPreview(null)} className="btn-secondary px-3 py-1.5 text-sm">Fermer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminPaiements() {
  const [rows, setRows] = useState<Array<Paiement & { profiles?: { nom: string; prenoms: string } }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('paiements').select('*, profiles(nom, prenoms)').order('date_paiement', { ascending: false });
      setRows((data as Array<Paiement & { profiles?: { nom: string; prenoms: string } }>) ?? []);
      setLoading(false);
    })();
  }, []);

  const confirmer = async (p: Paiement) => {
    const { error } = await supabase.rpc('confirmer_paiement_carte', { p_reference: p.reference });
    if (error) {
      alert("Confirmation refusée : " + error.message);
      return;
    }
    const refreshed = await supabase.from('paiements').select('*, profiles(nom, prenoms)').order('date_paiement', { ascending: false });
    setRows((refreshed.data as Array<Paiement & { profiles?: { nom: string; prenoms: string } }>) ?? []);
  };

  if (loading) return <Spinner />;

  return (
    <div className="card overflow-x-auto">
      <table className="w-full">
        <thead><tr className="border-b border-slate-200 dark:border-slate-700">
          <th className="table-th">Référence</th><th className="table-th">Technicien</th><th className="table-th">Montant</th>
          <th className="table-th">Méthode</th><th className="table-th">Statut</th><th className="table-th">Date</th><th className="table-th"></th>
        </tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
              <td className="table-td font-mono text-xs">{p.reference}</td>
              <td className="table-td">{p.profiles ? `${p.profiles.prenoms} ${p.profiles.nom}` : '-'}</td>
              <td className="table-td font-medium">{formatMoney(p.montant)}</td>
              <td className="table-td">{p.methode === 'mtn_momo' ? 'MTN MoMo' : p.methode === 'moov_money' ? 'Moov Money' : 'Espèces'}</td>
              <td className="table-td">
                <span className={`badge ${p.statut === 'confirme' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
                  {p.statut}
                </span>
              </td>
              <td className="table-td">{formatDateTime(p.date_paiement)}</td>
              <td className="table-td">
                {p.statut !== 'confirme' && (
                  <button onClick={() => confirmer(p)} className="btn-primary px-2 py-1 text-xs">Confirmer</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminContrats() {
  useGuardPrincipal();
  const [modele, setModele] = useState<{ id: string; version: string; contenu: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('contrat_modeles').select('*').eq('actif', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
      setModele(data as { id: string; version: string; contenu: string } | null);
    })();
  }, []);

  const enregistrer = async () => {
    if (!modele) return;
    setSaving(true);
    const version = `v${Date.now().toString(36)}`;
    // Désactiver l'ancien modèle puis publier le nouveau
    if (modele.id) await supabase.from('contrat_modeles').update({ actif: false }).eq('id', modele.id);
    await supabase.from('contrat_modeles').insert({ version, contenu: modele.contenu, actif: true });
    await supabase.rpc('log_activity', { p_action: 'modele_contrat_publie', p_details: version });
    setSaving(false);
    setMsg('Nouveau modèle publié en version ' + version + '.');
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Modifiez le modèle de contrat. Les variables {'{atelier}'}, {'{telephone}'} et {'{adresse}'} sont remplacées par les informations du technicien.
      </p>
      <div className="card p-4">
        {modele ? (
          <>
            <label className="label">Contenu du contrat</label>
            <textarea className="input font-mono" rows={14} value={modele.contenu}
              onChange={(e) => setModele({ ...modele, contenu: e.target.value })} />
            <button onClick={enregistrer} disabled={saving} className="btn-primary mt-3">
              {saving ? 'Publication...' : 'Publier une nouvelle version'}
            </button>
            {msg && <p className="mt-2 text-sm text-emerald-600">{msg}</p>}
          </>
        ) : (
          <p className="text-sm text-slate-500">Aucun modèle actif. Créez le premier modèle.</p>
        )}
      </div>
    </div>
  );
}

export function AdminJournaux() {
  const [rows, setRows] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(200);
      setRows((data as ActivityLog[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const filtered = rows.filter((r) => [r.action, r.details].join(' ').toLowerCase().includes(search.toLowerCase()));

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <input className="input sm:max-w-xs" placeholder="Rechercher dans les journaux..." value={search} onChange={(e) => setSearch(e.target.value)} />
      {filtered.length === 0 ? <EmptyState icon={<Activity className="h-12 w-12" />} titre="Aucune activité journalisée" /> : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((l) => (
            <div key={l.id} className="flex items-start justify-between gap-3 p-3 text-sm">
              <div>
                <p className="font-medium text-slate-800 dark:text-slate-100">{l.action}</p>
                {l.details && <p className="text-xs text-slate-500 dark:text-slate-400">{l.details}</p>}
              </div>
              <p className="shrink-0 text-xs text-slate-400">{formatDateTime(l.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminParametres() {
  useGuardPrincipal();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('app_settings').select('*');
      const map: Record<string, string> = {};
      for (const row of (data as Array<{ key: string; value: string }>) ?? []) map[row.key] = row.value;
      setSettings(map);
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    for (const [key, value] of Object.entries(settings)) {
      await supabase.from('app_settings').upsert({ key, value }, { onConflict: 'key' });
    }
    await supabase.rpc('log_activity', { p_action: 'parametres_modifies', p_details: Object.keys(settings).join(', ') });
    setSaving(false);
    setMsg('Paramètres enregistrés.');
  };

  if (loading) return <Spinner />;

  return (
    <div className="max-w-xl space-y-4">
      <div className="card space-y-3 p-5">
        {['contact_1', 'contact_2', 'localisation', 'prix_carte_pro'].map((k) => (
          <div key={k}>
            <label className="label capitalize">{k.split('_').join(' ')}</label>
            <input className="input" value={settings[k] ?? ''} onChange={(e) => setSettings((s) => ({ ...s, [k]: e.target.value }))} />
          </div>
        ))}
        <button onClick={save} disabled={saving} className="btn-primary">{saving ? 'Enregistrement...' : 'Enregistrer les paramètres'}</button>
        {msg && <p className="text-sm text-emerald-600">{msg}</p>}
      </div>
      <p className="text-xs text-slate-400">
        Note : l'upsert nécessite la politique UPDATE déjà en place. Les intégrations Mobile Money et SMS seront configurées ici lorsque leurs identifiants réels seront disponibles.
      </p>
    </div>
  );
}

export function AdminFactures() {
  useGuardPrincipal();
  const { profile } = useAuth();
  const [rows, setRows] = useState<Intervention[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [periode, setPeriode] = useState({ debut: '', fin: '' });
  const [techFilter, setTechFilter] = useState('tous');
  const [techs, setTechs] = useState<Profile[]>([]);
  const [editing, setEditing] = useState<Intervention | null>(null);
  const [form, setForm] = useState({ client_nom: '', client_telephone: '', marque: '', modele: '', description_panne: '', date_depot: '', prix: 0, avance: 0, statut: 'nouveau_depot' as StatutIntervention, raison: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [historyFor, setHistoryFor] = useState<Intervention | null>(null);
  const [history, setHistory] = useState<InterventionCorrection[]>([]);

  const load = useCallback(async () => {
    const [f, t] = await Promise.all([
      supabase.from('interventions').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').eq('role', 'technicien'),
    ]);
    setRows((f.data as Intervention[]) ?? []);
    setTechs((t.data as Profile[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = rows.filter((i) => {
    if (search && ![i.tracking_number, i.client_nom, i.technicien_nom, i.marque, i.modele].join(' ').toLowerCase().includes(search.toLowerCase())) return false;
    if (periode.debut && i.date_depot < periode.debut) return false;
    if (periode.fin && i.date_depot > periode.fin) return false;
    if (techFilter !== 'tous' && i.technician_id !== techFilter) return false;
    return true;
  });

  const startEdit = (i: Intervention) => {
    setEditing(i);
    setForm({
      client_nom: i.client_nom, client_telephone: i.client_telephone, marque: i.marque, modele: i.modele,
      description_panne: i.description_panne, date_depot: i.date_depot,
      prix: Number(i.prix_estime), avance: Number(i.avance), statut: i.statut, raison: '',
    });
  };

  const submitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError(''); setMsg('');
    setSaving(true);
    const { data, error: err } = await supabase.rpc('admin_corriger_intervention', {
      p_intervention_id: editing.id,
      p_client_nom: form.client_nom,
      p_client_telephone: form.client_telephone,
      p_marque: form.marque,
      p_modele: form.modele,
      p_description_panne: form.description_panne,
      p_date_depot: form.date_depot,
      p_prix: Number(form.prix) || 0,
      p_avance: Number(form.avance) || 0,
      p_statut: form.statut,
      p_raison: form.raison,
    });
    setSaving(false);
    if (err) { setError('Correction refusée : ' + err.message); return; }
    setMsg(`Version corrigée ${data} créée. Le reçu original est conservé dans les archives.`);
    await supabase.from('notifications').insert({
      user_id: editing.technician_id, titre: 'Facture corrigée',
      message: `Votre reçu ${editing.tracking_number} a été corrigé par l'administration (version ${data}). Raison : ${form.raison}`,
      type: 'warning',
    });
    setEditing(null);
    load();
  };

  const showHistory = async (i: Intervention) => {
    setHistoryFor(i);
    const { data } = await supabase.from('intervention_corrections').select('*').eq('intervention_id', i.id).order('created_at', { ascending: false });
    setHistory((data as InterventionCorrection[]) ?? []);
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Gestion des factures et reçus. Un reçu déjà délivré n'est jamais modifié silencieusement : chaque correction crée une nouvelle version, avec raison, date et identité de l'administrateur responsable.
      </p>

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div className="flex-1 sm:max-w-xs"><label className="label">Recherche (n°, client, technicien, atelier)</label>
          <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        </div>
        <div><label className="label">Du</label><input type="date" className="input" value={periode.debut} onChange={(e) => setPeriode((p) => ({ ...p, debut: e.target.value }))} /></div>
        <div><label className="label">Au</label><input type="date" className="input" value={periode.fin} onChange={(e) => setPeriode((p) => ({ ...p, fin: e.target.value }))} /></div>
        <div className="min-w-48"><label className="label">Technicien</label>
          <select className="input" value={techFilter} onChange={(e) => setTechFilter(e.target.value)}>
            <option value="tous">Tous</option>
            {techs.map((t) => <option key={t.id} value={t.id}>{t.prenoms} {t.nom} {t.nom_atelier ? `(${t.nom_atelier})` : ''}</option>)}
          </select>
        </div>
      </div>

      {msg && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{msg}</p>}
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="table-th">N° reçu</th><th className="table-th">Version</th><th className="table-th">Client</th><th className="table-th">Technicien</th>
            <th className="table-th">Date</th><th className="table-th">Montant</th><th className="table-th">Statut</th><th className="table-th">Actions</th>
          </tr></thead>
          <tbody>
            {filtered.map((i) => (
              <tr key={i.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                <td className="table-td font-mono text-xs">{i.tracking_number}</td>
                <td className="table-td">
                  <span className={`badge ${i.invoice_version > 1 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                    v{i.invoice_version ?? 1}{i.invoice_version > 1 ? ' - corrigée' : ''}
                  </span>
                </td>
                <td className="table-td">{i.client_nom}</td>
                <td className="table-td text-sm">{i.technicien_nom}</td>
                <td className="table-td text-sm">{formatDate(i.date_depot)}</td>
                <td className="table-td">{formatMoney(i.prix_estime)}</td>
                <td className="table-td"><StatusBadge label={STATUT_LABELS[i.statut]} className={STATUT_COLORS[i.statut]} /></td>
                <td className="table-td">
                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => startEdit(i)} className="text-xs text-emerald-600 hover:underline">Corriger</button>
                    <button onClick={() => showHistory(i)} className="text-xs text-slate-500 hover:underline">Historique ({i.invoice_version > 1 ? i.invoice_version - 1 : 0})</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <form onSubmit={submitCorrection} className="card space-y-3 p-5 animate-fade-in">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100">Corriger la facture {editing.tracking_number} (version {editing.invoice_version ?? 1})</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Client *</label><input required className="input" value={form.client_nom} onChange={(e) => setForm((f) => ({ ...f, client_nom: e.target.value }))} /></div>
            <div><label className="label">Téléphone client *</label><input required className="input" value={form.client_telephone} onChange={(e) => setForm((f) => ({ ...f, client_telephone: e.target.value }))} /></div>
            <div><label className="label">Date de dépôt *</label><input required type="date" className="input" value={form.date_depot} onChange={(e) => setForm((f) => ({ ...f, date_depot: e.target.value }))} /></div>
            <div><label className="label">Marque *</label><input required className="input" value={form.marque} onChange={(e) => setForm((f) => ({ ...f, marque: e.target.value }))} /></div>
            <div><label className="label">Modèle *</label><input required className="input" value={form.modele} onChange={(e) => setForm((f) => ({ ...f, modele: e.target.value }))} /></div>
            <div><label className="label">Prix (FCFA)</label><input type="number" min={0} className="input" value={form.prix} onChange={(e) => setForm((f) => ({ ...f, prix: Number(e.target.value) }))} /></div>
            <div><label className="label">Avance (FCFA)</label><input type="number" min={0} className="input" value={form.avance} onChange={(e) => setForm((f) => ({ ...f, avance: Number(e.target.value) }))} /></div>
            <div><label className="label">Statut</label>
              <select className="input" value={form.statut} onChange={(e) => setForm((f) => ({ ...f, statut: e.target.value as StatutIntervention }))}>
                {STATUTS_INTERVENTION.map((s) => <option key={s} value={s}>{STATUT_LABELS[s]}</option>)}
              </select>
            </div>
          </div>
          <div><label className="label">Description de la panne *</label><textarea required className="input" rows={2} value={form.description_panne} onChange={(e) => setForm((f) => ({ ...f, description_panne: e.target.value }))} /></div>
          <div><label className="label">Raison de la correction * (obligatoire, archivée)</label><textarea required minLength={5} className="input" rows={2} value={form.raison} onChange={(e) => setForm((f) => ({ ...f, raison: e.target.value }))} placeholder="Ex : erreur de saisie du montant..." /></div>
          <div className="flex gap-2">
            <button disabled={saving} className="btn-primary">{saving ? 'Enregistrement...' : 'Générer la version corrigée'}</button>
            <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Annuler</button>
          </div>
        </form>
      )}

      {historyFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setHistoryFor(null)}>
          <div className="card max-h-[80vh] w-full max-w-lg overflow-y-auto space-y-3 p-5 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold text-slate-800 dark:text-slate-100">Historique des corrections - {historyFor.tracking_number}</h3>
            {history.length === 0 ? <p className="text-sm text-slate-400">Aucune correction enregistrée.</p> : history.map((h) => (
              <div key={h.id} className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">
                <p className="font-medium">Version {h.version} - {formatDateTime(h.created_at)}</p>
                <p className="text-slate-600 dark:text-slate-300">Raison : {h.correction_reason}</p>
                <p className="text-xs text-slate-400">Par : {h.corrected_by_name ?? 'Administrateur'}</p>
              </div>
            ))}
            <button onClick={() => setHistoryFor(null)} className="btn-secondary w-full">Fermer</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminDeblocages() {
  const [rows, setRows] = useState<Deblocage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('deblocages').select('*').order('created_at', { ascending: false });
      setRows((data as Deblocage[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const filtered = rows.filter((d) =>
    [d.dossier_number, d.client_nom, d.technicien_nom, d.marque, d.modele].join(' ').toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <input className="input sm:max-w-xs" placeholder="Rechercher un dossier..." value={search} onChange={(e) => setSearch(e.target.value)} />
      {filtered.length === 0 ? <EmptyState icon={<ShieldAlert className="h-12 w-12" />} titre="Aucun dossier de déblocage" /> : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="table-th">N° dossier</th><th className="table-th">Client</th><th className="table-th">Téléphone</th>
              <th className="table-th">Technicien</th><th className="table-th">Statut</th><th className="table-th">Coût</th>
            </tr></thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                  <td className="table-td font-mono text-xs">{d.dossier_number}</td>
                  <td className="table-td">{d.client_nom}</td>
                  <td className="table-td">{d.marque} {d.modele}</td>
                  <td className="table-td text-sm">{d.technicien_nom}</td>
                  <td className="table-td"><StatusBadge label={STATUT_DEBLOCAGE_LABELS[d.statut]} className={STATUT_DEBLOCAGE_COLORS[d.statut]} /></td>
                  <td className="table-td">{formatMoney(d.cout)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminAnnuaire() {
  const [rows, setRows] = useState<TechRow[]>([]);
  const [cartes, setCartes] = useState<CartePro[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [arrondissement, setArrondissement] = useState('tous');
  const [statut, setStatut] = useState('tous');
  const [dateFilter, setDateFilter] = useState('');
  const [preview, setPreview] = useState<Profile | null>(null);

  useEffect(() => {
    (async () => {
      const [t, c] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'technicien').order('created_at', { ascending: false }),
        supabase.from('cartes_pro').select('*'),
      ]);
      setRows((t.data as TechRow[]) ?? []);
      setCartes((c.data as CartePro[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const carteDe = (id: string) => cartes.find((c) => c.technician_id === id && c.statut === 'active');

  const filtered = rows.filter((t) => {
    if (search && ![t.nom, t.prenoms, t.nom_atelier, t.telephone].join(' ').toLowerCase().includes(search.toLowerCase())) return false;
    if (arrondissement !== 'tous' && t.arrondissement !== arrondissement) return false;
    if (statut !== 'tous' && t.statut_validation !== statut) return false;
    if (dateFilter && !t.created_at.startsWith(dateFilter)) return false;
    return true;
  });

  const exportPDF = async () => {
    const { generateAnnuairePDF, downloadPDF } = await import('@/lib/pdf');
    const data = filtered.map((t) => ({
      nom: t.nom, prenoms: t.prenoms, nom_atelier: t.nom_atelier, arrondissement: t.arrondissement,
      identifiant_pro: carteDe(t.id)?.identifiant_pro ?? null, telephone: t.telephone, statut: t.statut_validation,
    }));
    const doc = await generateAnnuairePDF(data);
    downloadPDF(doc, 'liste-generale-techniciens.pdf');
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">Annuaire général des techniciens inscrits. Les numéros NPI et documents personnels ne sont jamais inclus dans les exports.</p>

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div className="flex-1 sm:max-w-xs"><label className="label">Recherche (nom, atelier, téléphone)</label>
          <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        </div>
        <div><label className="label">Arrondissement</label>
          <select className="input" value={arrondissement} onChange={(e) => setArrondissement(e.target.value)}>
            <option value="tous">Tous</option>
            {ARRONDISSEMENTS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div><label className="label">Statut</label>
          <select className="input" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="tous">Tous</option>
            <option value="valide">Actifs</option>
            <option value="en_attente">En attente</option>
            <option value="refuse">Refusés</option>
            <option value="suspendu">Suspendus</option>
          </select>
        </div>
        <div><label className="label">Inscrit le</label><input type="date" className="input" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} /></div>
        <button onClick={exportPDF} className="btn-primary"><Download className="h-4 w-4" /> Exporter en PDF ({filtered.length})</button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="table-th">Photo</th><th className="table-th">ID pro</th><th className="table-th">Nom et prénoms</th><th className="table-th">Atelier</th>
            <th className="table-th">Arrondissement</th><th className="table-th">Téléphone</th><th className="table-th">Inscription</th>
            <th className="table-th">Compte</th><th className="table-th">Carte</th><th className="table-th"></th>
          </tr></thead>
          <tbody>
            {filtered.map((t) => {
              const carte = carteDe(t.id);
              return (
                <tr key={t.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                  <td className="table-td">
                    {t.photo_url ? <img src={t.photo_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                      : <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">{`${t.prenoms.charAt(0)}${t.nom.charAt(0)}`.toUpperCase()}</div>}
                  </td>
                  <td className="table-td font-mono text-xs">{carte?.identifiant_pro ?? '-'}</td>
                  <td className="table-td font-medium">{t.prenoms} {t.nom}</td>
                  <td className="table-td text-sm">{t.nom_atelier || '-'}</td>
                  <td className="table-td text-sm">{t.arrondissement || '-'}</td>
                  <td className="table-td text-sm">{t.telephone}</td>
                  <td className="table-td text-sm">{formatDate(t.created_at)}</td>
                  <td className="table-td"><span className={`badge ${t.statut_validation === 'valide' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : t.statut_validation === 'en_attente' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>{t.statut_validation}</span></td>
                  <td className="table-td">
                    <span className={`badge ${carte ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>{carte ? 'Active' : 'Aucune'}</span>
                  </td>
                  <td className="table-td">
                    <button onClick={() => setPreview(t)} className="text-xs text-emerald-600 hover:underline">Consulter</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setPreview(null)}>
          <div className="card max-h-[80vh] w-full max-w-md overflow-y-auto space-y-3 p-6 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold text-slate-800 dark:text-slate-100">{preview.prenoms} {preview.nom}</h3>
            {preview.photo_url && <img src={preview.photo_url} alt="" className="h-24 w-24 rounded-full object-cover" />}
            <dl className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
              <p>Atelier : {preview.nom_atelier || '-'}</p>
              <p>Arrondissement : {preview.arrondissement || '-'} · Quartier : {preview.quartier || '-'}</p>
              <p>Commune : Bassila · Téléphone : {preview.telephone}</p>
              <p>E-mail : {preview.email}</p>
              <p>Inscrit le : {formatDate(preview.created_at)} · Statut : {preview.statut_validation}</p>
              <p>Carte : {carteDe(preview.id)?.identifiant_pro ?? 'Aucune'}</p>
              {preview.workshop_address && <p>Adresse atelier : {preview.workshop_address}</p>}
              {preview.workshop_latitude != null && preview.workshop_longitude != null && (
                <p>GPS : {preview.workshop_latitude}, {preview.workshop_longitude}</p>
              )}
            </dl>
            <button onClick={() => setPreview(null)} className="btn-secondary w-full">Fermer</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminSignerContrats() {
  useGuardPrincipal();
  const { profile } = useAuth();
  const [rows, setRows] = useState<Array<Contrat & { profiles?: { nom: string; prenoms: string; nom_atelier: string | null } }>>([]);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState<Contrat | null>(null);
  const [sigData, setSigData] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('contrats').select('*, profiles(nom, prenoms, nom_atelier)').order('accepte_le', { ascending: false });
    setRows((data as Array<Contrat & { profiles?: { nom: string; prenoms: string; nom_atelier: string | null } }>) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openSign = (c: Contrat) => {
    setSigning(c);
    setSigData('');
    setMsg(''); setError('');
  };

  const dessinerSignature = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    let drawing = false;
    const pos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
    };
    const down = (e: PointerEvent) => { drawing = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
    const move = (e: PointerEvent) => { if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
    const up = () => {
      drawing = false;
      canvas.toBlob((blob) => {
        if (!blob) return;
        const reader = new FileReader();
        reader.onload = () => setSigData(reader.result as string);
        reader.readAsDataURL(blob);
      }, 'image/png');
    };
    canvas.onpointerdown = down;
    canvas.onpointermove = move;
    canvas.onpointerup = up;
    canvas.onpointerleave = up;
  };

  const signer = async () => {
    if (!signing || !profile || !sigData) return;
    setError('');
    const { error: err } = await supabase.from('contrats').update({
      admin_signature: sigData,
      signed_at: new Date().toISOString(),
      signed_by: profile.id,
      signed_by_name: `${profile.prenoms} ${profile.nom}`.trim(),
      statut_signature: 'signe',
    }).eq('id', signing.id);
    if (err) { setError('Erreur lors de la signature : ' + err.message); return; }
    await supabase.rpc('log_activity', { p_action: 'contrat_signe_admin', p_details: `Contrat ${signing.id} version ${signing.version}` });
    await supabase.from('notifications').insert({
      user_id: signing.technician_id, titre: 'Contrat signé',
      message: `Votre contrat version ${signing.version} a été signé officiellement par l'administration. Téléchargez-le dans "Mon contrat".`,
      type: 'success',
    });
    setMsg('Contrat signé officiellement. Le document original est préservé, une copie signée est disponible.');
    setSigning(null);
    load();
  };

  const downloadSigned = async (c: Contrat, tech: { nom: string; prenoms: string; nom_atelier: string | null }) => {
    const { generateContratSignePDF, downloadPDF } = await import('@/lib/pdf');
    const doc = await generateContratSignePDF(c, { ...tech, npi: null });
    downloadPDF(doc, `contrat-signe-version-${c.version}.pdf`);
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Signez officiellement les contrats remplis par les techniciens. La signature bleu bic est apposée dans la zone réservée, avec date et identité du signataire. Aucune signature n'est ajoutée automatiquement.
      </p>
      {msg && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{msg}</p>}
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}

      {rows.length === 0 ? <EmptyState icon={<FileText className="h-12 w-12" />} titre="Aucun contrat rempli" /> : (
        <div className="space-y-3">
          {rows.map((c) => (
            <div key={c.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">{c.profiles ? `${c.profiles.prenoms} ${c.profiles.nom}` : 'Technicien'} - version {c.version}</p>
                  <p className="text-xs text-slate-400">Accepté le {formatDate(c.accepte_le)} par {c.signature_nom ?? '-'}</p>
                  <p className="mt-1 line-clamp-2 max-w-xl text-sm text-slate-500 dark:text-slate-400">{c.contenu.slice(0, 180)}...</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`badge ${c.statut_signature === 'signe' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
                    {c.statut_signature === 'signe' ? `Signé le ${formatDate(c.signed_at)} par ${c.signed_by_name ?? '-'}` : 'En attente de signature officielle'}
                  </span>
                  {c.statut_signature === 'signe' && (
                    <button onClick={() => downloadSigned(c, c.profiles ?? { nom: '', prenoms: '', nom_atelier: null })} className="btn-secondary px-2.5 py-1.5 text-sm"><Download className="h-4 w-4" /> PDF signé</button>
                  )}
                  {c.statut_signature !== 'signe' && (
                    <button onClick={() => openSign(c)} className="btn-primary px-2.5 py-1.5 text-sm"><PenLine className="h-4 w-4" /> Apposer la signature</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {signing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setSigning(null)}>
          <div className="card max-h-[85vh] w-full max-w-2xl overflow-y-auto space-y-4 p-6 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold text-slate-800 dark:text-slate-100">Signature officielle - version {signing.version}</h3>
            <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">{signing.contenu}</pre>
            <div>
              <label className="label">Zone de signature (dessinez votre signature en bleu bic)</label>
              <canvas
                ref={dessinerSignature}
                width={600}
                height={180}
                className="w-full touch-none rounded-lg border-2 border-dashed border-blue-300 bg-white"
              />
              <p className="mt-1 text-xs text-slate-400">La signature est enregistrée en bleu, positionnée dans la zone réservée du contrat.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={signer} disabled={!sigData} className="btn-primary">Enregistrer la signature officielle</button>
              <button onClick={() => setSigning(null)} className="btn-secondary">Annuler</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

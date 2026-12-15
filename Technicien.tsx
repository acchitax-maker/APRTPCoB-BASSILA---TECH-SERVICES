import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wrench, Plus, Search, FileDown, Receipt, Wallet, Clock, CheckCircle2, PackageCheck,
  Package, History, LayoutDashboard, Briefcase, IdCard, FileText, Smartphone, Pencil, X, Unlock, UserCog,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { DashLayout, DashboardTiles, StatCard, Spinner, EmptyState, StatusBadge } from '@/components/ui';
import { STATUTS_INTERVENTION, STATUT_LABELS, STATUT_COLORS } from '@/lib/types';
import type { Intervention, StatutIntervention, Notification, CompteClient, CartePro, Contrat, Paiement } from '@/lib/types';
import { formatMoney, formatDate, generateCodeConfidentiel } from '@/lib/format';
import { generateReceiptPDF, downloadPDF, generateCartePDF, generateContratPDF } from '@/lib/pdf';
import { TechProfil } from '@/pages/TechProfil';
import { TechDeblocages } from '@/pages/TechDeblocages';
import { PRIX_CARTE_PRO } from '@/lib/constants';

const emptyForm = {
  client_nom: '', client_telephone: '', client_email: '', marque: '', modele: '', imei: '',
  etat_general: '', description_panne: '', accessoires: '', date_depot: new Date().toISOString().slice(0, 10),
  diagnostic: '', travail_effectue: '', prix_estime: 0, avance: 0, statut: 'nouveau_depot' as StatutIntervention,
};

export function TechnicienLayout({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const load = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase.from('notifications').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(20);
    setNotifications((data as Notification[]) ?? []);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  const markAllRead = async () => {
    if (!profile) return;
    await supabase.from('notifications').update({ lu: true }).eq('user_id', profile.id).eq('lu', false);
    load();
  };

  return (
    <DashLayout
      title={`Bienvenue, ${profile?.prenoms || 'technicien'}`}
      subtitle={profile?.statut_validation === 'valide' ? 'Votre compte est validé. Bon travail !' : "Votre compte est en attente de validation par l'administrateur."}
      notifications={notifications}
      onMarkAllRead={markAllRead}
      nav={[
        { to: '/technicien', label: 'Tableau de bord', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        { to: '/technicien/interventions', label: 'Interventions', icon: <Wrench className="h-4 w-4" /> },
        { to: '/technicien/deblocages', label: 'Déblocages', icon: <Unlock className="h-4 w-4" /> },
        { to: '/technicien/comptes-clients', label: 'Comptes clients', icon: <Briefcase className="h-4 w-4" /> },
        { to: '/technicien/carte', label: 'Ma carte', icon: <IdCard className="h-4 w-4" /> },
        { to: '/technicien/contrat', label: 'Mon contrat', icon: <FileText className="h-4 w-4" /> },
        { to: '/technicien/profil', label: 'Mon profil', icon: <UserCog className="h-4 w-4" /> },
      ]}
    >
      {children}
    </DashLayout>
  );
}

export function TechDashboard() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Intervention[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      const { data } = await supabase.from('interventions').select('*').eq('technician_id', profile.id).order('created_at', { ascending: false });
      setItems((data as Intervention[]) ?? []);
      setLoading(false);
    })();
  }, [profile]);

  const stats = useMemo(() => {
    const total = items.length;
    const enCours = items.filter((i) => !['telephone_retire', 'intervention_annulee'].includes(i.statut)).length;
    const terminees = items.filter((i) => ['reparation_terminee', 'disponible_retrait', 'telephone_retire'].includes(i.statut)).length;
    const remis = items.filter((i) => i.statut === 'telephone_retire').length;
    const nonRetires = items.filter((i) => i.statut === 'disponible_retrait').length;
    const recettes = items.filter((i) => i.statut !== 'intervention_annulee').reduce((s, i) => s + Number(i.avance), 0);
    return { total, enCours, terminees, remis, nonRetires, recettes };
  }, [items]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <DashboardTiles title="Espace technicien" items={[
        { to: '/technicien/interventions', label: 'Mes interventions', icon: <Wrench className="h-5 w-5" /> },
        { to: '/technicien/deblocages', label: 'Dossiers de déblocage', icon: <Unlock className="h-5 w-5" /> },
        { to: '/technicien/comptes-clients', label: 'Comptes clients', icon: <Briefcase className="h-5 w-5" /> },
        { to: '/technicien/carte', label: 'Ma carte professionnelle', icon: <IdCard className="h-5 w-5" /> },
        { to: '/technicien/contrat', label: 'Mon contrat', icon: <FileText className="h-5 w-5" /> },
        { to: '/technicien/profil', label: 'Mon profil et sécurité', icon: <UserCog className="h-5 w-5" /> },
      ]} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard icon={<Wrench className="h-5 w-5" />} label="Interventions totales" value={stats.total} />
        <StatCard icon={<Clock className="h-5 w-5" />} label="En cours" value={stats.enCours} tone="amber" />
        <StatCard icon={<CheckCircle2 className="h-5 w-5" />} label="Terminées" value={stats.terminees} tone="blue" />
        <StatCard icon={<PackageCheck className="h-5 w-5" />} label="Remis aux clients" value={stats.remis} tone="slate" />
        <StatCard icon={<Package className="h-5 w-5" />} label="Non retirés" value={stats.nonRetires} tone="red" />
        <StatCard icon={<Wallet className="h-5 w-5" />} label="Recettes (avances)" value={formatMoney(stats.recettes)} />
      </div>

      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100">Dernières interventions</h2>
          <Link to="/technicien/interventions" className="btn-primary px-3 py-1.5 text-sm">
            <Plus className="h-4 w-4" /> Nouvelle intervention
          </Link>
        </div>
        {items.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={<Wrench className="h-12 w-12" />} titre="Aucune intervention" texte="Enregistrez votre premier dépôt pour voir apparaître les statistiques et générer des reçus." />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="table-th">N° suivi</th><th className="table-th">Client</th><th className="table-th">Téléphone</th>
                <th className="table-th">Statut</th><th className="table-th">Reste à payer</th>
              </tr></thead>
              <tbody>
                {items.slice(0, 5).map((i) => (
                  <tr key={i.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                    <td className="table-td font-mono text-xs">{i.tracking_number}</td>
                    <td className="table-td">{i.client_nom}</td>
                    <td className="table-td">{i.marque} {i.modele}</td>
                    <td className="table-td"><StatusBadge label={STATUT_LABELS[i.statut]} className={STATUT_COLORS[i.statut]} /></td>
                    <td className="table-td font-medium">{formatMoney(i.reste_a_payer)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function TechInterventions() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Intervention[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Intervention | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase.from('interventions').select('*').eq('technician_id', profile.id).order('created_at', { ascending: false });
    setItems((data as Intervention[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  const filtered = items.filter((i) =>
    [i.client_nom, i.client_telephone, i.tracking_number, i.marque, i.modele]
      .join(' ').toLowerCase().includes(search.toLowerCase())
  );

  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const startEdit = (i: Intervention) => {
    setEditing(i);
    setForm({
      client_nom: i.client_nom, client_telephone: i.client_telephone, client_email: i.client_email ?? '',
      marque: i.marque, modele: i.modele, imei: i.imei ?? '', etat_general: i.etat_general ?? '',
      description_panne: i.description_panne, accessoires: i.accessoires ?? '',
      date_depot: i.date_depot, diagnostic: i.diagnostic ?? '', travail_effectue: i.travail_effectue ?? '',
      prix_estime: Number(i.prix_estime), avance: Number(i.avance), statut: i.statut,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const payload = {
      client_nom: form.client_nom,
      client_telephone: form.client_telephone,
      client_email: form.client_email || null,
      marque: form.marque,
      modele: form.modele,
      imei: form.imei || null,
      etat_general: form.etat_general || null,
      description_panne: form.description_panne,
      accessoires: form.accessoires || null,
      date_depot: form.date_depot,
      diagnostic: form.diagnostic || null,
      travail_effectue: form.travail_effectue || null,
      prix_estime: Number(form.prix_estime) || 0,
      avance: Number(form.avance) || 0,
      reste_a_payer: Math.max(0, (Number(form.prix_estime) || 0) - (Number(form.avance) || 0)),
      statut: form.statut,
      technicien_nom: profile ? `${profile.prenoms} ${profile.nom}`.trim() : '',
    };
    let err = null;
    if (editing) {
      ({ error: err } = await supabase.from('interventions').update(payload).eq('id', editing.id));
    } else {
      ({ error: err } = await supabase.from('interventions').insert({ ...payload, technician_id: profile?.id, code_confidentiel: generateCodeConfidentiel() }).select().maybeSingle());
      const created = await supabase.from('interventions').select('*').eq('technician_id', profile?.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (created.data) {
        await supabase.from('notifications').insert({ user_id: profile!.id, titre: 'Nouvelle intervention', message: `Intervention ${((created.data as unknown) as Intervention).tracking_number} enregistrée pour ${payload.client_nom}.`, type: 'info' });
      }
      await supabase.rpc('log_activity', { p_action: 'nouvelle_intervention', p_details: payload.client_nom });
    }
    setSaving(false);
    if (err) {
      setError("Erreur d'enregistrement. Vérifiez les champs obligatoires.");
      return;
    }
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
    load();
  };

  const downloadReceipt = async (i: Intervention) => {
    const doc = await generateReceiptPDF(i, i.technician_id);
    downloadPDF(doc, `recu-${i.tracking_number}.pdf`);
  };

  const markRetired = async (i: Intervention) => {
    await supabase.from('interventions').update({ statut: 'telephone_retire', retrieved_at: new Date().toISOString() }).eq('id', i.id);
    load();
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Rechercher un client, un numéro..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button onClick={() => { setEditing(null); setForm(emptyForm); setShowForm(true); }} className="btn-primary">
          <Plus className="h-4 w-4" /> Nouvelle intervention
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="card space-y-4 p-5 animate-fade-in">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100">{editing ? "Modifier l'intervention" : 'Nouvelle intervention'}</h3>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
          </div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Informations du client</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Nom et prénoms *</label><input required className="input" value={form.client_nom} onChange={set('client_nom')} /></div>
            <div><label className="label">Téléphone *</label><input required className="input" value={form.client_telephone} onChange={set('client_telephone')} /></div>
            <div><label className="label">E-mail (facultatif)</label><input type="email" className="input" value={form.client_email} onChange={set('client_email')} /></div>
          </div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Informations du téléphone</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Marque *</label><input required className="input" value={form.marque} onChange={set('marque')} /></div>
            <div><label className="label">Modèle *</label><input required className="input" value={form.modele} onChange={set('modele')} /></div>
            <div><label className="label">IMEI (facultatif)</label><input className="input font-mono" value={form.imei} onChange={set('imei')} /></div>
            <div><label className="label">État général</label><input className="input" value={form.etat_general} onChange={set('etat_general')} /></div>
            <div><label className="label">Accessoires remis</label><input className="input" value={form.accessoires} onChange={set('accessoires')} placeholder="Chargeur, coque..." /></div>
            <div><label className="label">Date de dépôt *</label><input required type="date" className="input" value={form.date_depot} onChange={set('date_depot')} /></div>
          </div>
          <div><label className="label">Description de la panne *</label><textarea required className="input" rows={2} value={form.description_panne} onChange={set('description_panne')} /></div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Réparation</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><label className="label">Diagnostic</label><textarea className="input" rows={2} value={form.diagnostic} onChange={set('diagnostic')} /></div>
            <div><label className="label">Travail à effectuer</label><textarea className="input" rows={2} value={form.travail_effectue} onChange={set('travail_effectue')} /></div>
            <div><label className="label">Prix estimé (FCFA)</label><input type="number" min={0} className="input" value={form.prix_estime} onChange={set('prix_estime')} /></div>
            <div><label className="label">Avance versée (FCFA)</label><input type="number" min={0} className="input" value={form.avance} onChange={set('avance')} /></div>
            <div><label className="label">Statut</label>
              <select className="input" value={form.statut} onChange={set('statut')}>
                {STATUTS_INTERVENTION.map((s) => <option key={s} value={s}>{STATUT_LABELS[s]}</option>)}
              </select>
            </div>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Reste à payer calculé automatiquement : <strong>{formatMoney(Math.max(0, (Number(form.prix_estime) || 0) - (Number(form.avance) || 0)))}</strong></p>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
          <div className="flex gap-2">
            <button disabled={saving} className="btn-primary">{saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Enregistrer et générer le reçu'}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="btn-secondary">Annuler</button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={<History className="h-12 w-12" />} titre="Aucune intervention trouvée" texte="Enregistrez un dépôt ou modifiez votre recherche." />
      ) : (
        <div className="space-y-3">
          {filtered.map((i) => (
            <div key={i.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">{i.tracking_number}</span>
                    <StatusBadge label={STATUT_LABELS[i.statut]} className={STATUT_COLORS[i.statut]} />
                  </div>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{i.client_nom} - {i.marque} {i.modele}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{i.description_panne}</p>
                  <p className="mt-1 text-xs text-slate-400">Dépôt : {formatDate(i.date_depot)} · Code suivi : <span className="font-mono">{i.code_confidentiel}</span></p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-right text-sm">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{formatMoney(i.prix_estime)}</p>
                    <p className="text-xs text-slate-400">Reste : {formatMoney(i.reste_a_payer)}</p>
                  </div>
                  <button onClick={() => downloadReceipt(i)} className="btn-secondary px-2.5 py-1.5" title="Télécharger le reçu PDF"><FileDown className="h-4 w-4" /> Reçu</button>
                  {i.statut === 'disponible_retrait' && (
                    <button onClick={() => markRetired(i)} className="btn-primary px-2.5 py-1.5" title="Marquer comme retiré"><PackageCheck className="h-4 w-4" /> Retiré</button>
                  )}
                  <button onClick={() => startEdit(i)} className="btn-secondary px-2.5 py-1.5" title="Modifier"><Pencil className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TechComptesClients() {
  const { profile } = useAuth();
  const [items, setItems] = useState<CompteClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    type_compte: 'google' as CompteClient['type_compte'], client_nom: '', telephone: '',
    identifiant: '', date_creation: new Date().toISOString().slice(0, 10), observations: '', statut_dossier: 'actif' as CompteClient['statut_dossier'],
  });

  const load = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase.from('comptes_clients').select('*').eq('technician_id', profile.id).order('created_at', { ascending: false });
    setItems((data as CompteClient[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const { error } = await supabase.from('comptes_clients').insert({ ...form, technician_id: profile?.id });
    setSaving(false);
    if (error) { setError("Erreur d'enregistrement."); return; }
    setShowForm(false);
    setForm({ type_compte: 'google', client_nom: '', telephone: '', identifiant: '', date_creation: new Date().toISOString().slice(0, 10), observations: '', statut_dossier: 'actif' });
    load();
  };

  const close = async (c: CompteClient) => {
    await supabase.from('comptes_clients').update({ statut_dossier: 'ferme' }).eq('id', c.id);
    load();
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="max-w-xl text-sm text-slate-500 dark:text-slate-400">
          Registre des comptes créés ou configurés pour vos clients.
          <strong> Aucun mot de passe ni code de sécurité n'est enregistré ici</strong> - la remise des informations se fait directement au propriétaire du compte, avec son consentement.
        </p>
        <button onClick={() => setShowForm((s) => !s)} className="btn-primary shrink-0"><Plus className="h-4 w-4" /> Nouveau dossier</button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="card space-y-3 p-5 animate-fade-in">
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Type de compte *</label>
              <select className="input" value={form.type_compte} onChange={(e) => setForm((f) => ({ ...f, type_compte: e.target.value as CompteClient['type_compte'] }))}>
                <option value="google">Google</option><option value="icloud">iCloud</option><option value="autre">Autre</option>
              </select>
            </div>
            <div><label className="label">Nom du client *</label><input required className="input" value={form.client_nom} onChange={(e) => setForm((f) => ({ ...f, client_nom: e.target.value }))} /></div>
            <div><label className="label">Téléphone associé</label><input className="input" value={form.telephone} onChange={(e) => setForm((f) => ({ ...f, telephone: e.target.value }))} /></div>
            <div><label className="label">E-mail / identifiant du compte *</label><input required className="input" value={form.identifiant} onChange={(e) => setForm((f) => ({ ...f, identifiant: e.target.value }))} /></div>
            <div><label className="label">Date de l'intervention</label><input type="date" className="input" value={form.date_creation} onChange={(e) => setForm((f) => ({ ...f, date_creation: e.target.value }))} /></div>
            <div><label className="label">Statut du dossier</label>
              <select className="input" value={form.statut_dossier} onChange={(e) => setForm((f) => ({ ...f, statut_dossier: e.target.value as CompteClient['statut_dossier'] }))}>
                <option value="actif">Actif</option><option value="en_attente">En attente</option><option value="ferme">Fermé</option>
              </select>
            </div>
            <div className="sm:col-span-3"><label className="label">Observations</label><textarea className="input" rows={2} value={form.observations} onChange={(e) => setForm((f) => ({ ...f, observations: e.target.value }))} /></div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button disabled={saving} className="btn-primary">{saving ? 'Enregistrement...' : 'Enregistrer le dossier'}</button>
        </form>
      )}

      {items.length === 0 ? (
        <EmptyState icon={<Briefcase className="h-12 w-12" />} titre="Aucun dossier client" texte="Enregistrez ici les comptes créés pour vos clients (sans aucun mot de passe)." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="table-th">Type</th><th className="table-th">Client</th><th className="table-th">Identifiant</th>
              <th className="table-th">Téléphone</th><th className="table-th">Date</th><th className="table-th">Statut</th><th className="table-th"></th>
            </tr></thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                  <td className="table-td capitalize">{c.type_compte}</td>
                  <td className="table-td font-medium">{c.client_nom}</td>
                  <td className="table-td font-mono text-xs">{c.identifiant}</td>
                  <td className="table-td">{c.telephone || '-'}</td>
                  <td className="table-td">{formatDate(c.date_creation)}</td>
                  <td className="table-td">
                    <span className={`badge ${c.statut_dossier === 'actif' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                      {c.statut_dossier === 'actif' ? 'Actif' : c.statut_dossier === 'ferme' ? 'Fermé' : 'En attente'}
                    </span>
                  </td>
                  <td className="table-td">
                    {c.statut_dossier !== 'ferme' && (
                      <button onClick={() => close(c)} className="text-sm text-slate-400 hover:text-red-600" title="Fermer le dossier">Fermer</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function TechCarte() {
  const { profile } = useAuth();
  const [carte, setCarte] = useState<CartePro | null>(null);
  const [paiement, setPaiement] = useState<Paiement | null>(null);
  const [loading, setLoading] = useState(true);
  const [npi, setNpi] = useState('');
  const [npiOk, setNpiOk] = useState(false);
  const [npiError, setNpiError] = useState('');
  const [step, setStep] = useState<'npi' | 'paiement' | 'pret'>('npi');
  const [methode, setMethode] = useState<'mtn_momo' | 'moov_money'>('mtn_momo');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!profile) return;
    const { data: carteData } = await supabase.from('cartes_pro').select('*').eq('technician_id', profile.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    setCarte((carteData as CartePro) ?? null);
    const { data: payData } = await supabase.from('paiements').select('*').eq('technician_id', profile.id).eq('objet', 'carte_pro').order('date_paiement', { ascending: false }).limit(1).maybeSingle();
    setPaiement((payData as Paiement) ?? null);
    setLoading(false);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  const checkNpi = () => {
    if (!profile) return;
    if (!npi.trim() || npi.trim() !== (profile.npi ?? '')) {
      setNpiError('Ce numéro NPI ne correspond pas à votre compte validé.');
      return;
    }
    setNpiError('');
    setNpiOk(true);
    setStep('paiement');
  };

  const declarerPaiement = async () => {
    if (!profile) return;
    setSaving(true);
    setError('');
    const reference = 'PAY-' + Date.now().toString(36).toUpperCase();
    const { data, error } = await supabase.from('paiements').insert({
      technician_id: profile.id, montant: PRIX_CARTE_PRO, statut: 'confirme',
      reference, methode, objet: 'carte_pro',
    }).select().maybeSingle();
    if (error) { setError('Erreur lors de la déclaration du paiement.'); setSaving(false); return; }
    await supabase.rpc('log_activity', { p_action: 'paiement_carte_pro', p_details: `${PRIX_CARTE_PRO} FCFA - référence ${reference}` });
    await supabase.from('notifications').insert({ user_id: profile.id, titre: 'Paiement enregistré', message: `Paiement de ${PRIX_CARTE_PRO} FCFA confirmé (référence ${reference}).`, type: 'success' });
    setPaiement((data as Paiement) ?? null);
    setSaving(false);
    setStep('pret');
  };

  const downloadCarte = async () => {
    if (!profile || !carte) return;
    const doc = await generateCartePDF(carte, profile);
    downloadPDF(doc, `carte-pro-${carte.identifiant_pro}.pdf`);
  };

  if (loading) return <Spinner />;

  const payeConfirme = paiement?.statut === 'confirme' || !!carte;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {!carte ? (
        <>
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100"><IdCard className="h-5 w-5 text-emerald-600" /> Ma carte professionnelle</h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              La carte professionnelle est délivrée par l'administrateur principal après génération.
              Pour la télécharger, confirmez votre NPI puis réglez les frais de 1 125 FCFA.
            </p>
          </div>

          {step === 'npi' && (
            <div className="card space-y-3 p-5">
              <label className="label">Saisissez votre numéro NPI</label>
              <input className="input font-mono" value={npi} onChange={(e) => setNpi(e.target.value)} placeholder="NPI enregistré sur votre compte" />
              {npiError && <p className="text-sm text-red-600">{npiError}</p>}
              <button onClick={checkNpi} className="btn-primary">Vérifier mon NPI</button>
            </div>
          )}

          {step === 'paiement' && npiOk && (
            <div className="card space-y-3 p-5 animate-fade-in">
              <p className="text-sm text-slate-600 dark:text-slate-300">Conditions de paiement : frais de délivrance de la carte professionnelle de <strong>{PRIX_CARTE_PRO} FCFA</strong>, payables par Mobile Money.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button onClick={() => setMethode('mtn_momo')} className={`rounded-xl border-2 p-4 text-left transition-colors ${methode === 'mtn_momo' ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-slate-200 dark:border-slate-700'}`}>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">MTN MoMo</p><p className="text-xs text-slate-500">Paiement mobile MTN</p>
                </button>
                <button onClick={() => setMethode('moov_money')} className={`rounded-xl border-2 p-4 text-left transition-colors ${methode === 'moov_money' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-slate-200 dark:border-slate-700'}`}>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">Moov Money</p><p className="text-xs text-slate-500">Paiement mobile Moov</p>
                </button>
              </div>
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                Environnement de démonstration : la confirmation du paiement est simulée. Une capture d'écran ou une simple déclaration n'est jamais considérée comme une transaction confirmée. L'intégration réelle MTN MoMo / Moov Money sera activée lorsque les API et autorisations seront disponibles.
              </p>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button onClick={declarerPaiement} disabled={saving} className="btn-primary">{saving ? 'Traitement...' : `Payer ${PRIX_CARTE_PRO} FCFA`}</button>
            </div>
          )}

          {step === 'pret' && (
            <div className="card space-y-3 p-5 text-center animate-fade-in">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <p className="font-semibold text-slate-800 dark:text-slate-100">Paiement confirmé</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Votre paiement a été enregistré (référence <span className="font-mono">{paiement?.reference}</span>).
                Votre carte sera disponible dès sa génération par l'administrateur principal. Vous recevrez une notification.
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="card space-y-4 p-5">
          <div className="rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-900 p-6 text-white">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs opacity-80">APRTPCoB BASSILA - CARTE PROFESSIONNELLE</p>
                <p className="mt-3 text-lg font-bold">{profile?.prenoms} {profile?.nom}</p>
                <p className="text-sm opacity-90">{profile?.nom_atelier || 'Atelier indépendant'}</p>
                <p className="mt-3 font-mono text-xs opacity-90">ID : {carte.identifiant_pro} · NPI : {profile?.npi || '-'}</p>
                <p className="font-mono text-xs opacity-90">Délivrée le {formatDate(carte.date_delivrance)}{carte.date_validite ? ` · Valable jusqu'au ${formatDate(carte.date_validite)}` : ''}</p>
              </div>
              <span className={`badge ${carte.statut === 'active' ? 'bg-emerald-500/30 text-emerald-100' : 'bg-red-500/30 text-red-100'}`}>
                {carte.statut === 'active' ? 'Active' : carte.statut === 'revoquee' ? 'Révoquée' : 'Expirée'}
              </span>
            </div>
          </div>
          {carte.statut === 'active' && payeConfirme ? (
            <button onClick={downloadCarte} className="btn-primary w-full"><FileDown className="h-4 w-4" /> Télécharger ma carte (PDF)</button>
          ) : (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {carte.statut !== 'active' ? 'Votre carte a été révoquée ou expirée. Contactez l\'administrateur.' : 'Téléchargement bloqué : paiement non confirmé.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function TechContrat() {
  const { profile } = useAuth();
  const [modele, setModele] = useState<{ version: string; contenu: string } | null>(null);
  const [contrat, setContrat] = useState<Contrat | null>(null);
  const [loading, setLoading] = useState(true);
  const [champs, setChamps] = useState({ atelier: '', telephone: '', adresse: '' });
  const [signature, setSignature] = useState('');
  const [accepte, setAccepte] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!profile) return;
    const { data: mData } = await supabase.from('contrat_modeles').select('*').eq('actif', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
    setModele((mData as ContratModeleShape) ?? null);
    const { data: cData } = await supabase.from('contrats').select('*').eq('technician_id', profile.id).order('accepte_le', { ascending: false }).limit(1).maybeSingle();
    setContrat((cData as Contrat) ?? null);
    setLoading(false);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  const signer = async () => {
    if (!profile || !modele) return;
    setSaving(true);
    setError('');
    const contenu = modele.contenu
      .split('{atelier}').join(champs.atelier || (profile.nom_atelier ?? ''))
      .split('{telephone}').join(champs.telephone || profile.telephone)
      .split('{adresse}').join(champs.adresse || '');
    const { data, error } = await supabase.from('contrats').insert({
      technician_id: profile.id, version: modele.version, contenu,
      signature_nom: signature || `${profile.prenoms} ${profile.nom}`,
    }).select().maybeSingle();
    setSaving(false);
    if (error) { setError("Erreur lors de l'enregistrement du contrat."); return; }
    await supabase.rpc('log_activity', { p_action: 'contrat_accepte', p_details: `Version ${modele.version}` });
    await supabase.from('notifications').insert({ user_id: profile.id, titre: 'Contrat disponible', message: `Votre contrat professionnel version ${modele.version} a été enregistré.`, type: 'success' });
    setContrat((data as Contrat) ?? null);
  };

  const download = async () => {
    if (!contrat || !profile) return;
    const doc = (contrat.statut_signature === 'signe')
      ? await (await import('@/lib/pdf')).generateContratSignePDF(contrat, profile)
      : await generateContratPDF(contrat, profile);
    downloadPDF(doc, `contrat-${profile.nom}.pdf`);
  };

  if (loading) return <Spinner />;

  if (contrat) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100"><FileText className="h-5 w-5 text-emerald-600" /> Mon contrat professionnel</h2>
            <span className={`badge ${contrat.statut_signature === 'signe' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
              {contrat.statut_signature === 'signe' ? `Version ${contrat.version} signée` : `Version ${contrat.version} acceptée - en attente de signature officielle`}
            </span>
          </div>
          <pre className="mt-4 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">{contrat.contenu}</pre>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Accepté le {formatDate(contrat.accepte_le)} par {contrat.signature_nom}</p>
        </div>
        <button onClick={download} className="btn-primary w-full sm:w-auto"><FileDown className="h-4 w-4" /> Télécharger le contrat (PDF)</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="card p-6">
        <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100"><FileText className="h-5 w-5 text-emerald-600" /> Mon contrat professionnel</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Remplissez vos informations, lisez les conditions puis acceptez pour signer électroniquement.</p>
        {modele ? (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div><label className="label">Nom de l'atelier</label><input className="input" value={champs.atelier} onChange={(e) => setChamps((c) => ({ ...c, atelier: e.target.value }))} placeholder={profile?.nom_atelier ?? ''} /></div>
              <div><label className="label">Téléphone</label><input className="input" value={champs.telephone} onChange={(e) => setChamps((c) => ({ ...c, telephone: e.target.value }))} placeholder={profile?.telephone} /></div>
              <div><label className="label">Adresse de l'atelier</label><input className="input" value={champs.adresse} onChange={(e) => setChamps((c) => ({ ...c, adresse: e.target.value }))} /></div>
            </div>
            <pre className="mt-4 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">{modele.contenu
              .split('{atelier}').join(champs.atelier || (profile?.nom_atelier ?? '…'))
              .split('{telephone}').join(champs.telephone || profile?.telephone || '…')
              .split('{adresse}').join(champs.adresse || '…')}</pre>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div><label className="label">Signature (tapez vos nom et prénoms)</label><input className="input" value={signature} onChange={(e) => setSignature(e.target.value)} placeholder={`${profile?.prenoms} ${profile?.nom}`} /></div>
              <label className="flex items-end gap-2 pb-2 text-sm text-slate-600 dark:text-slate-300">
                <input type="checkbox" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} className="h-4 w-4 rounded accent-emerald-600" />
                J'ai lu et j'accepte les clauses de ce contrat (version {modele.version}).
              </label>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button onClick={signer} disabled={!accepte || saving} className="btn-primary mt-4">{saving ? 'Enregistrement...' : 'Accepter et signer'}</button>
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Aucun modèle de contrat n'est encore disponible. L'administrateur principal doit d'abord le publier.</p>
        )}
      </div>
    </div>
  );
}

interface ContratModeleShape { version: string; contenu: string }

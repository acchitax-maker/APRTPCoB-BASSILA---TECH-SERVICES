import { useCallback, useEffect, useState } from 'react';
import {
  Plus, Search, FileDown, Pencil, X, PackageCheck, History,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Spinner, EmptyState, StatusBadge } from '@/components/ui';
import { STATUTS_DEBLOCAGE, STATUT_DEBLOCAGE_LABELS, STATUT_DEBLOCAGE_COLORS, TYPES_DEBLOCAGE } from '@/lib/types';
import type { Deblocage, StatutDeblocage, TypeDeblocage } from '@/lib/types';
import { formatMoney, formatDate } from '@/lib/format';
import { generateDeblocagePDF, downloadPDF } from '@/lib/pdf';

const emptyForm = {
  client_nom: '', client_telephone: '', client_contact_secondaire: '',
  marque: '', modele: '', imei: '', etat_general: '', description_probleme: '',
  type_deblocage: 'reseau_operateur' as TypeDeblocage, description_demande: '',
  cout: 0, avance: 0, date_depot: new Date().toISOString().slice(0, 10),
  statut: 'nouveau_dossier' as StatutDeblocage,
};

export function TechDeblocages() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Deblocage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Deblocage | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [justificatifUrl, setJustificatifUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase.from('deblocages').select('*').eq('technician_id', profile.id).order('created_at', { ascending: false });
    setItems((data as Deblocage[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const startEdit = (d: Deblocage) => {
    setEditing(d);
    setForm({
      client_nom: d.client_nom, client_telephone: d.client_telephone, client_contact_secondaire: d.client_contact_secondaire ?? '',
      marque: d.marque, modele: d.modele, imei: d.imei ?? '', etat_general: d.etat_general ?? '',
      description_probleme: d.description_probleme, type_deblocage: d.type_deblocage,
      description_demande: d.description_demande ?? '',
      cout: Number(d.cout), avance: Number(d.avance), date_depot: d.date_depot, statut: d.statut,
    });
    setJustificatifUrl(d.justificatif_url);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const uploadJustificatif = async (file: File, userId: string): Promise<string | null> => {
    const path = `${userId}/justificatif-${Date.now()}`;
    const { error: upErr } = await supabase.storage.from('documents').upload(path, file);
    if (upErr) return null;
    const { data } = await supabase.storage.from('documents').createSignedUrl(path, 60 * 60 * 24 * 7);
    return data?.signedUrl ?? null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');
    if (!form.client_nom.trim() || !form.client_telephone.trim() || !form.marque.trim() || !form.modele.trim() || !form.description_probleme.trim()) {
      setError('Veuillez remplir tous les champs obligatoires.');
      return;
    }
    setSaving(true);
    const payload = {
      client_nom: form.client_nom,
      client_telephone: form.client_telephone,
      client_contact_secondaire: form.client_contact_secondaire || null,
      marque: form.marque,
      modele: form.modele,
      imei: form.imei || null,
      etat_general: form.etat_general || null,
      description_probleme: form.description_probleme,
      type_deblocage: form.type_deblocage,
      description_demande: form.description_demande || null,
      justificatif_url: justificatifUrl,
      cout: Number(form.cout) || 0,
      avance: Number(form.avance) || 0,
      reste_a_payer: Math.max(0, (Number(form.cout) || 0) - (Number(form.avance) || 0)),
      date_depot: form.date_depot,
      statut: form.statut,
      technicien_nom: `${profile.prenoms} ${profile.nom}`.trim(),
    };
    let err = null;
    if (editing) {
      ({ error: err } = await supabase.from('deblocages').update(payload).eq('id', editing.id));
    } else {
      ({ error: err } = await supabase.from('deblocages').insert({ ...payload, technician_id: profile.id }).select().maybeSingle());
      await supabase.rpc('log_activity', { p_action: 'nouveau_deblocage', p_details: payload.client_nom });
    }
    setSaving(false);
    if (err) { setError("Erreur d'enregistrement du dossier."); return; }
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
    setJustificatifUrl(null);
    load();
  };

  const downloadReceipt = async (d: Deblocage) => {
    const doc = await generateDeblocagePDF(d);
    downloadPDF(doc, `recu-deblocage-${d.dossier_number}.pdf`);
  };

  const markRetired = async (d: Deblocage) => {
    await supabase.from('deblocages').update({ statut: 'telephone_retire', updated_at: new Date().toISOString() }).eq('id', d.id);
    load();
  };

  if (loading) return <Spinner />;

  const filtered = items.filter((d) =>
    [d.client_nom, d.client_telephone, d.dossier_number, d.marque, d.modele].join(' ').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
        Contrôle de propriété : chaque dossier de déblocage exige la vérification de la propriété ou de l'autorisation du client
        (preuve d'achat, pièce d'identité, autorisation écrite). Aucune procédure de contournement des protections antivol
        ou des mécanismes de sécurité des appareils n'est réalisée via cette plateforme.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Rechercher un dossier, un client..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button onClick={() => { setEditing(null); setForm(emptyForm); setShowForm(true); }} className="btn-primary">
          <Plus className="h-4 w-4" /> Nouveau dossier de déblocage
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="card space-y-4 p-5 animate-fade-in">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100">{editing ? 'Modifier le dossier' : 'Nouveau dossier de déblocage'}</h3>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
          </div>

          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Informations du client</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Nom et prénom *</label><input required className="input" value={form.client_nom} onChange={set('client_nom')} /></div>
            <div><label className="label">Numéro de téléphone *</label><input required className="input" value={form.client_telephone} onChange={set('client_telephone')} /></div>
            <div><label className="label">Contact secondaire (facultatif)</label><input className="input" value={form.client_contact_secondaire} onChange={set('client_contact_secondaire')} /></div>
          </div>

          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Informations du téléphone</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Marque *</label><input required className="input" value={form.marque} onChange={set('marque')} /></div>
            <div><label className="label">Modèle *</label><input required className="input" value={form.modele} onChange={set('modele')} /></div>
            <div><label className="label">IMEI (facultatif)</label><input className="input font-mono" value={form.imei} onChange={set('imei')} /></div>
            <div><label className="label">État général</label><input className="input" value={form.etat_general} onChange={set('etat_general')} /></div>
            <div className="sm:col-span-2"><label className="label">Description du problème *</label><input required className="input" value={form.description_probleme} onChange={set('description_probleme')} /></div>
          </div>

          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Type de déblocage *</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {TYPES_DEBLOCAGE.map((t) => (
              <label key={t.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition-colors ${form.type_deblocage === t.value ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-200 dark:border-slate-700'}`}>
                <input type="radio" name="type_deblocage" checked={form.type_deblocage === t.value} onChange={() => setForm((f) => ({ ...f, type_deblocage: t.value }))} className="accent-emerald-600" />
                {t.label}
              </label>
            ))}
          </div>

          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Informations complémentaires</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2"><label className="label">Description de la demande</label><textarea className="input" rows={2} value={form.description_demande} onChange={set('description_demande')} /></div>
            <div><label className="label">Justificatif de propriété / autorisation (si nécessaire)</label>
              <input type="file" accept="image/*,application/pdf" className="input"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file && profile) {
                    const url = await uploadJustificatif(file, profile.id);
                    if (url) setJustificatifUrl(url);
                  }
                }} />
              {justificatifUrl && <p className="mt-1 text-xs text-emerald-600">Justificatif téléversé.</p>}
            </div>
            <div><label className="label">Coût de l'intervention (FCFA)</label><input type="number" min={0} className="input" value={form.cout} onChange={set('cout')} /></div>
            <div><label className="label">Avance reçue (FCFA)</label><input type="number" min={0} className="input" value={form.avance} onChange={set('avance')} /></div>
            <div><label className="label">Date de dépôt *</label><input required type="date" className="input" value={form.date_depot} onChange={set('date_depot')} /></div>
            <div><label className="label">Statut</label>
              <select className="input" value={form.statut} onChange={set('statut')}>
                {STATUTS_DEBLOCAGE.map((s) => <option key={s} value={s}>{STATUT_DEBLOCAGE_LABELS[s]}</option>)}
              </select>
            </div>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Reste à payer calculé automatiquement : <strong>{formatMoney(Math.max(0, (Number(form.cout) || 0) - (Number(form.avance) || 0)))}</strong></p>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
          <div className="flex gap-2">
            <button disabled={saving} className="btn-primary">{saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Enregistrer le dossier'}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="btn-secondary">Annuler</button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={<History className="h-12 w-12" />} titre="Aucun dossier de déblocage" texte="Enregistrez votre premier dossier pour générer un reçu PDF avec QR code." />
      ) : (
        <div className="space-y-3">
          {filtered.map((d) => (
            <div key={d.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">{d.dossier_number}</span>
                    <StatusBadge label={STATUT_DEBLOCAGE_LABELS[d.statut]} className={STATUT_DEBLOCAGE_COLORS[d.statut]} />
                  </div>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{d.client_nom} - {d.marque} {d.modele}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{d.description_probleme}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Type : {TYPES_DEBLOCAGE.find((t) => t.value === d.type_deblocage)?.label} · Dépôt : {formatDate(d.date_depot)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-right text-sm">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{formatMoney(d.cout)}</p>
                    <p className="text-xs text-slate-400">Reste : {formatMoney(d.reste_a_payer)}</p>
                  </div>
                  <button onClick={() => downloadReceipt(d)} className="btn-secondary px-2.5 py-1.5" title="Télécharger le reçu PDF"><FileDown className="h-4 w-4" /> Reçu</button>
                  {d.statut === 'intervention_terminee' && (
                    <button onClick={() => markRetired(d)} className="btn-primary px-2.5 py-1.5"><PackageCheck className="h-4 w-4" /> Retiré</button>
                  )}
                  <button onClick={() => startEdit(d)} className="btn-secondary px-2.5 py-1.5" title="Modifier"><Pencil className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-400">Numéro de dossier unique attribué automatiquement (format DBG-AAAA-NNNN).</p>
    </div>
  );
}

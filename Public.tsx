import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Smartphone, Wrench, ShieldCheck, Search, Users, FileText, Phone as PhoneIcon,
  MapPin, ArrowRight, CheckCircle2, Clock, Package, PackageCheck, AlertTriangle, Sun, Moon,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { STATUT_LABELS, STATUT_COLORS, STATUTS_INTERVENTION } from '@/lib/types';
import { formatMoney, formatDate } from '@/lib/format';
import { Logo } from '@/components/ui';
import type { TrackResult, SignalementStatut } from '@/lib/types';

function useThemeToggle() {
  const current = document.documentElement.classList.contains('dark');
  const toggle = () => {
    const next = !current;
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('apc-theme', next ? 'dark' : 'light');
  };
  return toggle;
}

export function ThemeButton() {
  const toggle = useThemeToggle();
  const dark = document.documentElement.classList.contains('dark');
  return (
    <button onClick={toggle} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800" aria-label="Basculer le thème">
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

const TIMELINE: Array<{ key: string; label: string }> = [
  { key: 'nouveau_depot', label: 'Dépôt' },
  { key: 'en_diagnostic', label: 'Diagnostic' },
  { key: 'reparation_en_cours', label: 'Réparation' },
  { key: 'reparation_terminee', label: 'Terminée' },
  { key: 'disponible_retrait', label: 'Retrait' },
  { key: 'telephone_retire', label: 'Remis' },
];

export function SuiviPage() {
  const [numero, setNumero] = useState('');
  const [code, setCode] = useState('');
  const [result, setResult] = useState<TrackResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    const { data, error } = await supabase.rpc('track_intervention', {
      p_tracking: numero.trim(),
      p_code: code.trim(),
    });
    setLoading(false);
    if (error || !data || data.length === 0) {
      setError('Aucune intervention trouvée avec ce numéro et ce code. Vérifiez le reçu de dépôt.');
      return;
    }
    setResult(data[0] as TrackResult);
  };

  // Progression : index du statut courant dans la timeline
  const stepIndex = result ? TIMELINE.findIndex((t) => t.key === result.statut) : -1;
  const cancelled = result?.statut === 'intervention_annulee';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <Logo size="sm" />
            <span className="font-bold text-slate-800 dark:text-slate-100">Suivi de réparation</span>
          </Link>
          <ThemeButton />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 animate-fade-in">
        {!result ? (
          <form onSubmit={submit} className="card mx-auto max-w-md space-y-4 p-6">
            <div className="flex flex-col items-center gap-2 text-center">
              <Search className="h-10 w-10 text-emerald-500" />
              <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">Suivre mon téléphone</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Utilisez le numéro de suivi et le code confidentiel figurant sur votre reçu de dépôt.
              </p>
            </div>
            <div>
              <label className="label">Numéro de suivi</label>
              <input required className="input font-mono" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="APC-2026-0001" />
            </div>
            <div>
              <label className="label">Code confidentiel</label>
              <input required className="input font-mono" value={code} onChange={(e) => setCode(e.target.value)} placeholder="4 chiffres" maxLength={6} />
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
            <button disabled={loading} className="btn-primary w-full">{loading ? 'Recherche...' : 'Rechercher'}</button>
          </form>
        ) : (
          <div className="space-y-4">
            <button onClick={() => { setResult(null); setNumero(''); setCode(''); }} className="text-sm text-emerald-600 hover:underline dark:text-emerald-400">
              ← Nouvelle recherche
            </button>
            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm text-slate-500 dark:text-slate-400">{result.tracking_number}</p>
                  <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{result.marque} {result.modele}</h2>
                </div>
                <span className={`badge ${STATUT_COLORS[result.statut]}`}>{STATUT_LABELS[result.statut]}</span>
              </div>

              {!cancelled && (
                <div className="mt-6">
                  <div className="flex items-center">
                    {TIMELINE.map((t, idx) => {
                      const done = stepIndex >= idx;
                      return (
                        <div key={t.key} className="flex flex-1 items-center last:flex-none">
                          <div className="flex flex-col items-center">
                            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-400 dark:bg-slate-700 dark:text-slate-500'}`}>
                              {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                            </div>
                            <span className="mt-1 hidden text-[10px] font-medium text-slate-500 sm:block dark:text-slate-400">{t.label}</span>
                          </div>
                          {idx < TIMELINE.length - 1 && (
                            <div className={`mx-1 h-1 flex-1 rounded ${stepIndex > idx ? 'bg-emerald-600' : 'bg-slate-200 dark:bg-slate-700'}`} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div><dt className="text-xs font-medium text-slate-400">Atelier</dt><dd className="text-sm font-medium">{result.atelier_nom}</dd></div>
                <div><dt className="text-xs font-medium text-slate-400">Technicien</dt><dd className="text-sm font-medium">{result.technicien_nom}</dd></div>
                <div><dt className="text-xs font-medium text-slate-400">Date de dépôt</dt><dd className="text-sm font-medium">{formatDate(result.date_depot)}</dd></div>
                <div><dt className="text-xs font-medium text-slate-400">Dernière mise à jour</dt><dd className="text-sm font-medium">{formatDate(result.updated_at)}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs font-medium text-slate-400">Diagnostic communiqué</dt><dd className="text-sm">{result.diagnostic || "En cours d'examen"}</dd></div>
              </dl>

              <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl bg-emerald-50 p-4 text-center dark:bg-emerald-900/20">
                <div><p className="text-xs text-slate-500 dark:text-slate-400">Estimé</p><p className="font-bold text-slate-800 dark:text-slate-100">{formatMoney(result.prix_estime)}</p></div>
                <div><p className="text-xs text-slate-500 dark:text-slate-400">Déjà payé</p><p className="font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(result.avance)}</p></div>
                <div><p className="text-xs text-slate-500 dark:text-slate-400">Reste à payer</p><p className="font-bold text-red-600 dark:text-red-400">{formatMoney(result.reste_a_payer)}</p></div>
              </div>
            </div>
          </div>
        )}
      </main>
      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400 dark:border-slate-800">
        © {new Date().getFullYear()} APRTPCoB Bassila - Tech Services
      </footer>
    </div>
  );
}

export function SignalementPage() {
  const [form, setForm] = useState({
    declarant_nom: '', declarant_telephone: '', marque: '', modele: '', imei: '',
    description: '', date_perte: '', lieu_perte: '', coordonnees_contact: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error } = await supabase.from('signalements').insert({
      declarant_nom: form.declarant_nom,
      declarant_telephone: form.declarant_telephone,
      marque: form.marque,
      modele: form.modele,
      imei: form.imei,
      description: form.description || null,
      date_perte: form.date_perte || null,
      lieu_perte: form.lieu_perte || null,
      coordonnees_contact: form.coordonnees_contact || null,
      statut: 'en_attente',
    });
    setLoading(false);
    if (error) {
      setError("Erreur lors de l'enregistrement. Vérifiez les champs (l'IMEI est obligatoire).");
      return;
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="card w-full max-w-md p-8 text-center animate-fade-in">
          <ShieldCheck className="mx-auto h-14 w-14 text-emerald-500" />
          <h2 className="mt-4 text-xl font-bold">Signalement enregistré</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Votre dossier a le statut <strong>EN ATTENTE DE VÉRIFICATION</strong>. L'administrateur examinera votre signalement.
            Aucune information personnelle ne sera publiée sans vérification.
          </p>
          <Link to="/" className="btn-primary mt-6 w-full">Retour à l'accueil</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <Logo size="sm" />
            <span className="font-bold text-slate-800 dark:text-slate-100">Signaler un téléphone perdu ou volé</span>
          </Link>
          <ThemeButton />
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8 animate-fade-in">
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div className="flex items-start gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>Après soumission, le dossier est <strong>en attente de vérification</strong>. Seul l'administrateur principal peut valider le signalement après examen.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Nom du déclarant *</label><input required className="input" value={form.declarant_nom} onChange={set('declarant_nom')} /></div>
            <div><label className="label">Votre téléphone *</label><input required type="tel" className="input" value={form.declarant_telephone} onChange={set('declarant_telephone')} /></div>
            <div><label className="label">Marque *</label><input required className="input" value={form.marque} onChange={set('marque')} placeholder="Tecno, Samsung..." /></div>
            <div><label className="label">Modèle *</label><input required className="input" value={form.modele} onChange={set('modele')} /></div>
            <div className="sm:col-span-2"><label className="label">Numéro IMEI *</label><input required className="input font-mono" value={form.imei} onChange={set('imei')} placeholder="15 chiffres" /></div>
            <div><label className="label">Date approximative de perte / vol</label><input type="date" className="input" value={form.date_perte} onChange={set('date_perte')} /></div>
            <div><label className="label">Lieu de perte / vol</label><input className="input" value={form.lieu_perte} onChange={set('lieu_perte')} placeholder="Marché de Bassila..." /></div>
            <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input" rows={3} value={form.description} onChange={set('description')} /></div>
            <div className="sm:col-span-2"><label className="label">Coordonnées pour vous contacter</label><input className="input" value={form.coordonnees_contact} onChange={set('coordonnees_contact')} placeholder="Autre numéro, e-mail, personne à contacter..." /></div>
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
          <button disabled={loading} className="btn-primary w-full">{loading ? 'Envoi...' : 'Déposer le signalement'}</button>
        </form>
      </main>
    </div>
  );
}

export function LegalPage({ type }: { type: 'cgu' | 'confidentialite' }) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <Logo size="sm" />
            <span className="font-bold text-slate-800 dark:text-slate-100">{type === 'cgu' ? "Conditions générales d'utilisation" : 'Politique de confidentialité'}</span>
          </Link>
          <ThemeButton />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 animate-fade-in">
        <div className="card space-y-4 p-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {type === 'cgu' ? (
            <>
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Conditions générales d'utilisation</h2>
              <p><strong>1. Objet.</strong> Les présentes conditions régissent l'utilisation de la plateforme APRTPCoB BASSILA - TECH SERVICES, destinée à l'organisation, au suivi et à la sécurisation des activités des techniciens de réparation de téléphones mobiles de Bassila, au Bénin.</p>
              <p><strong>2. Comptes.</strong> L'accès à l'espace technicien est réservé aux membres dont le dossier a été validé par l'administrateur principal. Chaque utilisateur est responsable de la confidentialité de ses identifiants.</p>
              <p><strong>3. Interventions et reçus.</strong> Chaque dépôt de téléphone fait l'objet d'un reçu avec numéro de suivi unique et code confidentiel. Le technicien est responsable de l'exactitude des informations enregistrées.</p>
              <p><strong>4. Signalements.</strong> Les signalements de téléphones perdus ou volés sont soumis à vérification. Aucune personne n'est présentée comme responsable d'un vol sans vérification par l'administrateur principal.</p>
              <p><strong>5. Cartes professionnelles.</strong> La carte professionnelle est délivrée par l'administrateur principal après paiement de 1 125 FCFA. Elle reste la propriété de l'APRTPCoB et peut être révoquée.</p>
              <p><strong>6. Responsabilité.</strong> La plateforme est un outil d'organisation. La responsabilité du traitement effectif des réparations et des paiements reste entre le technicien et le client.</p>
              <p><strong>7. Contact.</strong> 01 97 15 10 40 / 01 97 52 08 96 - Bassila, Bénin.</p>
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Politique de confidentialité</h2>
              <p><strong>1. Données collectées.</strong> La plateforme collecte les informations nécessaires à l'identification des techniciens (identité, NPI, documents professionnels), au suivi des interventions (client, téléphone, panne, montants) et au traitement des signalements (IMEI, déclaration).</p>
              <p><strong>2. Protection des données sensibles.</strong> Les codes de vérification sont chiffrés avant stockage. Aucun mot de passe de compte client (Google, iCloud, etc.) n'est enregistré dans la base. Les documents justificatifs sont stockés dans un espace privé accessible uniquement aux personnes autorisées.</p>
              <p><strong>3. Accès restreint.</strong> Chaque technicien n'accède qu'à ses propres interventions. Les clients n'accèdent qu'au suivi de leurs dépôts via leur numéro et code. Les administrateurs juniors ont un accès limité et journalisé.</p>
              <p><strong>4. Publication.</strong> Les informations personnelles des déclarants ne sont jamais publiées automatiquement. Aucune personne n'est désignée comme responsable d'un vol sans vérification.</p>
              <p><strong>5. Vos droits.</strong> Pour exercer vos droits d'accès, de rectification ou de suppression, contactez l'administrateur principal au 01 97 15 10 40.</p>
              <p><strong>6. Sécurité.</strong> Les données sont hébergées chez Supabase avec chiffrement, politiques d'accès par ligne (Row Level Security) et journalisation des actions administratives.</p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

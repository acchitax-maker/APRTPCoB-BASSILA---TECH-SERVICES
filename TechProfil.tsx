import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCog, Save, MapPin, Lock, Camera, Navigation, ShieldCheck, MailCheck, Phone, LocateFixed,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Spinner } from '@/components/ui';
import { ARRONDISSEMENTS } from '@/lib/types';
import type { Profile } from '@/lib/types';
import { formatDate } from '@/lib/format';

export function TechProfil() {
  const { profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    photo_url: '', nom_atelier: '', telephone: '', email: '',
    arrondissement: '', quartier: '', workshop_address: '',
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [loc, setLoc] = useState({ lat: '', lon: '' });
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');

  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      photo_url: profile.photo_url ?? '',
      nom_atelier: profile.nom_atelier ?? '',
      telephone: profile.telephone ?? '',
      email: profile.email ?? '',
      arrondissement: profile.arrondissement ?? '',
      quartier: profile.quartier ?? '',
      workshop_address: profile.workshop_address ?? '',
    });
    setLoc({
      lat: profile.workshop_latitude != null ? String(profile.workshop_latitude) : '',
      lon: profile.workshop_longitude != null ? String(profile.workshop_longitude) : '',
    });
  }, [profile]);

  const uploadPhoto = async (file: File, userId: string): Promise<string | null> => {
    const path = `${userId}/photo-${Date.now()}`;
    const { error: upErr } = await supabase.storage.from('documents').upload(path, file, { upsert: true });
    if (upErr) return null;
    const { data } = await supabase.storage.from('documents').createSignedUrl(path, 60 * 60 * 24 * 7);
    return data?.signedUrl ?? null;
  };

  const saveProfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true); setMsg(''); setError('');
    let photoUrl = form.photo_url;
    if (photoFile) {
      const uploaded = await uploadPhoto(photoFile, profile.id);
      if (uploaded) photoUrl = uploaded;
    }
    const { error: err } = await supabase.from('profiles').update({
      photo_url: photoUrl || null,
      nom_atelier: form.nom_atelier || null,
      telephone: form.telephone,
      email: form.email,
      arrondissement: form.arrondissement || null,
      quartier: form.quartier || null,
      workshop_address: form.workshop_address || null,
      updated_at: new Date().toISOString(),
    }).eq('id', profile.id);
    setSaving(false);
    if (err) {
      setError("Erreur d'enregistrement" + (err.message.includes('Champs protégés') ? ' : champs protégés modifiés.' : '.'));
      return;
    }
    await supabase.rpc('log_activity', { p_action: 'profil_modifie', p_details: profile.id });
    await refreshProfile();
    setMsg('Modifications enregistrées avec succès.');
  };

  const useGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsMsg('La géolocalisation n\'est pas disponible sur cet appareil.');
      return;
    }
    setGpsBusy(true); setGpsMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLoc({ lat: pos.coords.latitude.toFixed(6), lon: pos.coords.longitude.toFixed(6) });
        setGpsBusy(false);
        setGpsMsg('Position GPS capturée. N\'oubliez pas d\'enregistrer.');
      },
      () => { setGpsBusy(false); setGpsMsg('Autorisation refusée ou position indisponible. Saisissez l\'adresse manuellement.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const saveLocalisation = async () => {
    if (!profile) return;
    setSaving(true); setMsg(''); setError('');
    const { error: err } = await supabase.from('profiles').update({
      workshop_address: form.workshop_address || null,
      workshop_latitude: loc.lat ? Number(loc.lat) : null,
      workshop_longitude: loc.lon ? Number(loc.lon) : null,
      updated_at: new Date().toISOString(),
    }).eq('id', profile.id);
    setSaving(false);
    if (err) { setError('Erreur lors de l\'enregistrement de la localisation.'); return; }
    await supabase.rpc('log_activity', { p_action: 'localisation_atelier', p_details: form.workshop_address || '' });
    await refreshProfile();
    setMsg('Localisation de l\'atelier enregistrée.');
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setPwdMsg(''); setPwdError('');
    if (pwd.next !== pwd.confirm) { setPwdError('Les nouveaux mots de passe ne correspondent pas.'); return; }
    if (pwd.next.length < 6) { setPwdError('Le nouveau mot de passe doit contenir au moins 6 caractères.'); return; }
    setPwdSaving(true);
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: profile.email, password: pwd.current,
    });
    if (signInErr) {
      setPwdSaving(false);
      setPwdError('Mot de passe actuel incorrect.');
      return;
    }
    const { error: updErr } = await supabase.auth.updateUser({ password: pwd.next });
    setPwdSaving(false);
    if (updErr) { setPwdError('Erreur lors du changement de mot de passe.'); return; }
    await supabase.rpc('log_activity', { p_action: 'mot_de_passe_modifie', p_details: profile.id });
    setPwd({ current: '', next: '', confirm: '' });
    setPwdMsg('Mot de passe modifié avec succès.');
  };

  const sendReset = async () => {
    if (!profile) return;
    const { error } = await supabase.auth.resetPasswordForEmail(profile.email);
    if (!error) setResetSent(true);
  };

  if (!profile) return <Spinner />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {msg && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{msg}</p>}

      {/* MON PROFIL PROFESSIONNEL */}
      <form onSubmit={saveProfil} className="card space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
          <UserCog className="h-5 w-5 text-emerald-600" /> MON PROFIL PROFESSIONNEL
        </h2>

        <div className="flex items-center gap-4">
          {form.photo_url ? (
            <img src={form.photo_url} alt="Photo de profil" className="h-20 w-20 rounded-full object-cover ring-2 ring-emerald-200 dark:ring-emerald-800" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-xl font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              {`${profile.prenoms.charAt(0)}${profile.nom.charAt(0)}`.toUpperCase()}
            </div>
          )}
          <label className="btn-secondary cursor-pointer">
            <Camera className="h-4 w-4" /> Changer la photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        {photoFile && <p className="text-xs text-slate-500">Photo sélectionnée : {photoFile.name} (sera enregistrée avec le formulaire)</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Nom de l'atelier</label><input className="input" value={form.nom_atelier} onChange={(e) => setForm((f) => ({ ...f, nom_atelier: e.target.value }))} /></div>
          <div><label className="label"><Phone className="mr-1 inline h-4 w-4" />Téléphone (après vérification par code à la création)</label><input required className="input" value={form.telephone} onChange={(e) => setForm((f) => ({ ...f, telephone: e.target.value }))} /></div>
          <div><label className="label"><MailCheck className="mr-1 inline h-4 w-4" />E-mail (compte de connexion)</label><input required type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></div>
          <div>
            <label className="label">Arrondissement</label>
            <select className="input" value={form.arrondissement} onChange={(e) => setForm((f) => ({ ...f, arrondissement: e.target.value }))}>
              <option value="">-- Non précisé --</option>
              {ARRONDISSEMENTS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div><label className="label">Quartier / village</label><input className="input" value={form.quartier} onChange={(e) => setForm((f) => ({ ...f, quartier: e.target.value }))} /></div>
        </div>

        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          <p className="flex items-center gap-1.5 font-medium"><ShieldCheck className="h-4 w-4" /> Informations protégées (modifiables uniquement sur demande à l'administrateur principal)</p>
          <p className="mt-1">Numéro NPI : <span className="font-mono">{profile.npi || '-'}</span> · Date de naissance : {formatDate(profile.date_naissance)} · Statut : {profile.statut_validation} · Documents administratifs : verrouillés.</p>
        </div>

        <button disabled={saving} className="btn-primary"><Save className="h-4 w-4" /> {saving ? 'Enregistrement...' : 'ENREGISTRER LES MODIFICATIONS'}</button>
      </form>

      {/* SÉCURITÉ DE MON COMPTE */}
      <form onSubmit={changePassword} className="card space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
          <Lock className="h-5 w-5 text-emerald-600" /> SÉCURITÉ DE MON COMPTE
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Votre identité est vérifiée avec votre mot de passe actuel. Les mots de passe ne sont jamais stockés en clair.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">Mot de passe actuel *</label><input required type="password" className="input" value={pwd.current} onChange={(e) => setPwd((p) => ({ ...p, current: e.target.value }))} /></div>
          <div><label className="label">Nouveau mot de passe *</label><input required type="password" className="input" minLength={6} value={pwd.next} onChange={(e) => setPwd((p) => ({ ...p, next: e.target.value }))} /></div>
          <div><label className="label">Confirmation *</label><input required type="password" className="input" minLength={6} value={pwd.confirm} onChange={(e) => setPwd((p) => ({ ...p, confirm: e.target.value }))} /></div>
        </div>
        {pwdError && <p className="text-sm text-red-600">{pwdError}</p>}
        {pwdMsg && <p className="text-sm text-emerald-600">{pwdMsg}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={pwdSaving} className="btn-primary">{pwdSaving ? 'Vérification...' : 'MODIFIER MON MOT DE PASSE'}</button>
          {resetSent
            ? <p className="text-sm text-emerald-600">E-mail de réinitialisation envoyé.</p>
            : <button type="button" onClick={sendReset} className="text-sm text-slate-500 underline hover:text-emerald-600">Réinitialiser par e-mail</button>}
        </div>
      </form>

      {/* LOCALISATION DE MON ATELIER */}
      <div className="card space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
          <MapPin className="h-5 w-5 text-emerald-600" /> LOCALISATION DE MON ATELIER
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Nom de l'atelier</label><input className="input" value={form.nom_atelier} onChange={(e) => setForm((f) => ({ ...f, nom_atelier: e.target.value }))} /></div>
          <div>
            <label className="label">Arrondissement</label>
            <select className="input" value={form.arrondissement} onChange={(e) => setForm((f) => ({ ...f, arrondissement: e.target.value }))}>
              <option value="">-- Non précisé --</option>
              {ARRONDISSEMENTS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div><label className="label">Commune</label><input className="input" defaultValue="Bassila" readOnly /></div>
          <div><label className="label">Quartier ou village</label><input className="input" value={form.quartier} onChange={(e) => setForm((f) => ({ ...f, quartier: e.target.value }))} /></div>
        </div>
        <div><label className="label">Adresse détaillée (saisie manuelle)</label><textarea className="input" rows={2} value={form.workshop_address} onChange={(e) => setForm((f) => ({ ...f, workshop_address: e.target.value }))} placeholder="Repère, rue, bâtiment..." /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Latitude GPS (facultatif)</label><input className="input font-mono" value={loc.lat} onChange={(e) => setLoc((l) => ({ ...l, lat: e.target.value }))} placeholder="9.123456" /></div>
          <div><label className="label">Longitude GPS (facultatif)</label><input className="input font-mono" value={loc.lon} onChange={(e) => setLoc((l) => ({ ...l, lon: e.target.value }))} placeholder="1.654321" /></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={useGps} disabled={gpsBusy} className="btn-secondary"><Navigation className="h-4 w-4" /> {gpsBusy ? 'Localisation...' : <><LocateFixed className="h-4 w-4" /> Utiliser la position GPS du téléphone</>}</button>
          <button type="button" onClick={saveLocalisation} disabled={saving} className="btn-primary"><Save className="h-4 w-4" /> ENREGISTRER MA LOCALISATION</button>
          <button type="button" onClick={() => navigate('/technicien/profil')} className="text-sm text-slate-400 underline">Modifier ultérieurement</button>
        </div>
        {gpsMsg && <p className="text-sm text-slate-500">{gpsMsg}</p>}
        <p className="text-xs text-slate-400">Vos coordonnées GPS ne sont pas publiées automatiquement : elles ne sont visibles que par l'administrateur principal.</p>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wrench, ShieldCheck, Mail, Lock, User as UserIcon, Phone, Building2, IdCard, CalendarDays, Upload, CheckCircle2, MapPin, KeyRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Logo, ThemeToggle } from '@/components/ui';
import { ARRONDISSEMENTS } from '@/lib/types';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [noAdmin, setNoAdmin] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState('');
  const navigate = useNavigate();

  // Vérifie si aucun administrateur principal n'existe encore (premier lancement)
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('profiles').select('id').eq('role', 'admin_principal').limit(1).maybeSingle();
      setNoAdmin(!data);
    })();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError('Identifiants incorrects. Vérifiez votre e-mail et votre mot de passe.');
      return;
    }
    // Récupérer le rôle pour rediriger
    const { data: prof } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    if (prof?.role === 'technicien') navigate('/technicien');
    else if (prof?.role === 'admin_principal' || prof?.role === 'admin_junior') navigate('/admin');
    else navigate('/');
  };

  const claimAdmin = async () => {
    setClaiming(true);
    setClaimMsg('');
    setError('');
    // D'abord créer le compte si nécessaire
    let userId: string | null = null;
    const { data: signIn, error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
    if (signInErr) {
      const { data: signUp, error: signUpErr } = await supabase.auth.signUp({ email, password });
      if (signUpErr || !signUp.user) {
        setClaiming(false);
        setError('Impossible de créer le compte administrateur. Vérifiez e-mail et mot de passe (6 caractères minimum).');
        return;
      }
      userId = signUp.user.id;
    } else {
      userId = signIn.user.id;
    }
    // Créer le profil s'il n'existe pas
    const { data: prof } = await supabase.from('profiles').select('id').eq('id', userId!).maybeSingle();
    if (!prof) {
      await supabase.from('profiles').insert({ id: userId, role: 'client', statut_validation: 'en_attente', email });
    }
    const { data: ok, error: rpcErr } = await supabase.rpc('setup_admin_principal');
    setClaiming(false);
    if (rpcErr || !ok) {
      setClaimMsg('Un administrateur principal existe déjà. Connectez-vous normalement.');
      return;
    }
    await supabase.rpc('log_activity', { p_action: 'creation_admin_principal', p_details: email });
    navigate('/admin');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-8 flex flex-col items-center gap-3">
          <Logo size="lg" />
          <h1 className="text-center text-2xl font-bold text-slate-800 dark:text-slate-100">APRTPCoB BASSILA</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Tech Services - Espace de connexion</p>
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div>
            <label className="label"><Mail className="mr-1 inline h-4 w-4" />Adresse e-mail</label>
            <input type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
          </div>
          <div>
            <label className="label"><Lock className="mr-1 inline h-4 w-4" />Mot de passe</label>
            <input type="password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
          <button disabled={loading} className="btn-primary w-full">
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            Pas encore de compte technicien ?{' '}
            <Link to="/inscription-technicien" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              Inscrivez-vous
            </Link>
          </p>
          {noAdmin && (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
              <p className="font-medium">Premier lancement</p>
              <p className="mt-1">Aucun administrateur principal n'existe encore. Saisissez un e-mail et un mot de passe ci-dessus, puis cliquez pour créer le compte administrateur principal.</p>
              <button onClick={claimAdmin} disabled={claiming} className="btn-primary mt-2 w-full">
                {claiming ? 'Création...' : 'Créer le compte administrateur principal'}
              </button>
              {claimMsg && <p className="mt-2">{claimMsg}</p>}
            </div>
          )}
          <p className="text-center text-sm">
            <Link to="/mot-de-passe-oublie" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Mot de passe oublié ?</Link>
          </p>
          <p className="text-center text-sm">
            <Link to="/" className="text-slate-400 hover:underline">Retour à l'accueil</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false },
    });
    setLoading(false);
    if (otpError) {
      setError('Impossible d\'envoyer le code. Vérifiez l\'adresse e-mail ou contactez l\'administrateur.');
      return;
    }
    setStep('code');
    setMessage('Un code de validation à 6 chiffres a été envoyé à cette adresse e-mail.');
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setLoading(false);
    if (verifyError) {
      setError('Code invalide ou expiré. Demandez un nouveau code.');
      return;
    }
    setStep('password');
    setMessage('Adresse e-mail vérifiée. Choisissez maintenant un nouveau mot de passe.');
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Le nouveau mot de passe doit contenir au moins 6 caractères.'); return; }
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return; }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (!updateError) await supabase.auth.signOut();
    setLoading(false);
    if (updateError) {
      setError('Impossible d\'enregistrer le nouveau mot de passe. Recommencez la procédure.');
      return;
    }
    navigate('/connexion?reset=1');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-8 flex flex-col items-center gap-3">
          <Logo size="lg" />
          <h1 className="text-center text-2xl font-bold text-slate-800 dark:text-slate-100">Réinitialiser mon mot de passe</h1>
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">Un code de validation sécurisé vous sera envoyé par e-mail.</p>
        </div>
        <form onSubmit={step === 'email' ? sendCode : step === 'code' ? verifyCode : updatePassword} className="card space-y-4 p-6">
          {step === 'email' && <div><label className="label"><Mail className="mr-1 inline h-4 w-4" />Adresse e-mail du compte</label><input required type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" /></div>}
          {step === 'code' && <div><label className="label"><KeyRound className="mr-1 inline h-4 w-4" />Code reçu par e-mail</label><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} className="input text-center text-lg tracking-[0.4em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" /><p className="mt-2 text-xs text-slate-500">Adresse vérifiée : {email}</p></div>}
          {step === 'password' && <div className="space-y-3"><div><label className="label"><Lock className="mr-1 inline h-4 w-4" />Nouveau mot de passe</label><input required minLength={6} type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} /></div><div><label className="label">Confirmation</label><input required minLength={6} type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div></div>}
          {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{message}</p>}
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
          <button disabled={loading} className="btn-primary w-full">{loading ? 'Vérification...' : step === 'email' ? 'Envoyer le code' : step === 'code' ? 'Valider le code' : 'Enregistrer le nouveau mot de passe'}</button>
          {step === 'code' && <button type="button" onClick={sendCode} className="w-full text-sm text-emerald-600 hover:underline dark:text-emerald-400">Renvoyer un code</button>}
          <Link to="/connexion" className="block text-center text-sm text-slate-400 hover:underline">Retour à la connexion</Link>
        </form>
      </div>
    </div>
  );
}

export function RegisterTechnicienPage() {
  const [form, setForm] = useState({
    nom_atelier: '', nom: '', prenoms: '', date_naissance: '', telephone: '', email: '',
    npi: '', arrondissement: '', quartier: '', password: '', confirm: '',
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [carteFile, setCarteFile] = useState<File | null>(null);
  const [docsFile, setDocsFile] = useState<File | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpDemo, setOtpDemo] = useState('');
  const [otpError, setOtpError] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const uploadIfAny = async (file: File | null, userId: string, kind: string): Promise<string | null> => {
    if (!file) return null;
    const path = `${userId}/${kind}-${Date.now()}`;
    const { error } = await supabase.storage.from('documents').upload(path, file);
    if (error) return null;
    const { data } = await supabase.storage.from('documents').createSignedUrl(path, 60 * 60 * 24 * 7);
    return data?.signedUrl ?? null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    if (form.password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setLoading(true);
    const { data: signUp, error: signUpErr } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
    });
    if (signUpErr || !signUp.user) {
      setError(signUpErr?.message.includes('already registered')
        ? 'Un compte existe déjà avec cet e-mail.'
        : "Erreur lors de l'inscription. Vérifiez les informations.");
      setLoading(false);
      return;
    }
    const userId = signUp.user.id;
    const photoUrl = await uploadIfAny(photo, userId, 'photo');
    const carteUrl = await uploadIfAny(carteFile, userId, 'carte');
    const docsUrl = await uploadIfAny(docsFile, userId, 'documents');
    const { error: profErr } = await supabase.from('profiles').insert({
      id: userId,
      role: 'technicien',
      statut_validation: 'en_attente',
      nom: form.nom,
      prenoms: form.prenoms,
      date_naissance: form.date_naissance || null,
      telephone: form.telephone,
      email: form.email,
      npi: form.npi || null,
      arrondissement: form.arrondissement,
      quartier: form.quartier || null,
      nom_atelier: form.nom_atelier || null,
      photo_url: photoUrl,
      documents_url: docsUrl,
      carte_pro_url: carteUrl,
    });
    if (profErr) {
      setError('Compte créé mais profil incomplet. Contactez l\'administrateur.');
      setLoading(false);
      return;
    }
    await supabase.rpc('log_activity', { p_action: 'inscription_technicien', p_details: `${form.prenoms} ${form.nom} - ${form.nom_atelier}` });
    setLoading(false);
    setSuccess(true);
  };

  const sendOtp = async () => {
    setOtpError('');
    const { data, error } = await supabase.rpc('create_otp', { p_canal: 'email' });
    if (error) { setOtpError('Erreur lors de l\'envoi du code. Êtes-vous connecté ?'); return; }
    setOtpDemo(String(data));
    setOtpSent(true);
  };

  const verifyOtp = async () => {
    setOtpError('');
    const { data: ok } = await supabase.rpc('verify_otp', { p_code: otpCode });
    if (!ok) {
      setOtpError('Code invalide ou expiré. Demandez un nouveau code.');
      return;
    }
    navigate('/connexion?verifie=1');
  };

  if (success) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="card w-full max-w-md p-8 text-center animate-fade-in">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
          <h2 className="mt-4 text-xl font-bold text-slate-800 dark:text-slate-100">Inscription soumise !</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Votre dossier est en attente de vérification. Vérifiez votre e-mail avec le code reçu,
            puis votre compte sera examiné par l'administrateur principal. Vous serez notifié dès la validation.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Link to="/connexion" className="btn-primary">Aller à la connexion</Link>
            <Link to="/" className="btn-secondary">Retour à l'accueil</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 dark:bg-slate-950">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="mx-auto max-w-2xl animate-fade-in">
        <div className="mb-6 flex flex-col items-center gap-2">
          <Logo size="lg" />
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Inscription technicien</h1>
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            Votre compte sera actif après vérification du code et validation par l'administrateur principal.
          </p>
        </div>

        <form onSubmit={submit} className="card space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label"><Building2 className="mr-1 inline h-4 w-4" />Nom de l'atelier</label>
              <input className="input" value={form.nom_atelier} onChange={set('nom_atelier')} placeholder="Ex : Atelier Digital Bassila" />
            </div>
            <div>
              <label className="label"><UserIcon className="mr-1 inline h-4 w-4" />Nom *</label>
              <input required className="input" value={form.nom} onChange={set('nom')} />
            </div>
            <div>
              <label className="label"><UserIcon className="mr-1 inline h-4 w-4" />Prénoms *</label>
              <input required className="input" value={form.prenoms} onChange={set('prenoms')} />
            </div>
            <div>
              <label className="label"><CalendarDays className="mr-1 inline h-4 w-4" />Date de naissance</label>
              <input type="date" className="input" value={form.date_naissance} onChange={set('date_naissance')} />
            </div>
            <div>
              <label className="label"><Phone className="mr-1 inline h-4 w-4" />Téléphone *</label>
              <input required type="tel" className="input" value={form.telephone} onChange={set('telephone')} placeholder="01 97 ..." />
            </div>
            <div>
              <label className="label"><Mail className="mr-1 inline h-4 w-4" />E-mail *</label>
              <input required type="email" className="input" value={form.email} onChange={set('email')} />
            </div>
            <div>
              <label className="label"><IdCard className="mr-1 inline h-4 w-4" />Numéro NPI</label>
              <input className="input" value={form.npi} onChange={set('npi')} placeholder="NPI du technicien" />
            </div>
            <div>
              <label className="label"><MapPin className="mr-1 inline h-4 w-4" />Sélectionner mon arrondissement *</label>
              <select required className="input" value={form.arrondissement} onChange={set('arrondissement')}>
                <option value="">-- Choisir obligatoirement --</option>
                {ARRONDISSEMENTS.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="label"><MapPin className="mr-1 inline h-4 w-4" />Quartier / village</label>
              <input className="input" value={form.quartier} onChange={set('quartier')} placeholder="Distinct de l'arrondissement" />
            </div>
            <div>
              <label className="label"><Lock className="mr-1 inline h-4 w-4" />Mot de passe *</label>
              <input required type="password" className="input" value={form.password} onChange={set('password')} minLength={6} />
            </div>
            <div>
              <label className="label"><Lock className="mr-1 inline h-4 w-4" />Confirmation *</label>
              <input required type="password" className="input" value={form.confirm} onChange={set('confirm')} minLength={6} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label"><Upload className="mr-1 inline h-4 w-4" />Photo de profil</label>
              <input type="file" accept="image/*" className="input" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            </div>
            <div>
              <label className="label"><Upload className="mr-1 inline h-4 w-4" />Carte professionnelle</label>
              <input type="file" accept="image/*,application/pdf" className="input" onChange={(e) => setCarteFile(e.target.files?.[0] ?? null)} />
            </div>
            <div>
              <label className="label"><Upload className="mr-1 inline h-4 w-4" />Documents justificatifs</label>
              <input type="file" accept="image/*,application/pdf" className="input" onChange={(e) => setDocsFile(e.target.files?.[0] ?? null)} />
            </div>
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</p>}
          <button disabled={loading} className="btn-primary w-full">
            <Wrench className="h-4 w-4" />
            {loading ? 'Envoi du dossier...' : 'Créer mon compte technicien'}
          </button>
          <p className="text-center text-sm">
            <Link to="/connexion" className="text-slate-400 hover:underline">Déjà inscrit ? Se connecter</Link>
          </p>
        </form>

        {otpSent && (
          <div className="card mt-4 space-y-3 p-6 animate-fade-in">
            <h3 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
              <ShieldCheck className="h-5 w-5 text-emerald-500" /> Vérification par code
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Un code à 6 chiffres a été généré pour votre compte. En production, il serait envoyé par SMS ou e-mail.
            </p>
            {otpDemo && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                Mode démonstration - votre code : <span className="font-mono font-bold">{otpDemo}</span>
              </p>
            )}
            <div className="flex gap-2">
              <input className="input" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="Code à 6 chiffres" maxLength={6} />
              <button onClick={verifyOtp} className="btn-primary shrink-0">Vérifier</button>
            </div>
            <button onClick={sendOtp} className="text-sm text-emerald-600 hover:underline dark:text-emerald-400">Renvoyer un nouveau code</button>
            {otpError && <p className="text-sm text-red-600 dark:text-red-400">{otpError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

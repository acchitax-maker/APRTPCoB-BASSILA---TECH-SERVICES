/*
# Sécurité : RLS, policies, fonctions serveur et stockage

1. Policies RLS (activées par table)
- `profiles` : chacun lit/modifie sa ligne ; les admins lisent tout ; le rôle et le statut ne sont modifiables que par fonctions dédiées.
- `interventions` : le technicien ne voit que ses interventions ; les admins les voient toutes.
- `comptes_clients`, `contrats`, `paiements` : accès propriétaire + lecture admin.
- `signalements` : création publique (formulaire anonyme), lecture réservée aux admins, modification par l'admin principal.
- `cartes_pro` : lecture par le technicien concerné, écriture réservée à l'admin principal.
- `notifications` : lecture/mise à jour par le destinataire.
- `activity_logs` : écriture par l'utilisateur courant, lecture admin.
- `app_settings` : lecture publique, écriture admin principal.
- `otp_codes` : aucune policy (accès uniquement via fonctions SECURITY DEFINER).

2. Fonctions serveur (SECURITY DEFINER)
- `track_intervention(numero, code)` : suivi client public par numéro + code confidentiel (renvoie les champs sûrs, jamais le code).
- `create_otp(canal)` / `verify_otp(code)` : émission et vérification de codes hashés.
- `setup_admin_principal()` : le premier compte créé peut revendiquer le rôle d'administrateur principal (uniquement si aucun n'existe).
- `admin_set_profile_status(id, statut)` / `admin_set_profile_role(id, role)` : réservées à l'admin principal.
- `log_activity(action, details)` : journalisation.
- `seed_demo_data()` : données fictives de démonstration pour le technicien courant.

3. Stockage
- Bucket privé `documents` : chaque utilisateur ne lit/écrit que dans son dossier (nom = son identifiant).

4. Grants
- Chaque table reçoit uniquement les privilèges utilisés, pour les rôles ciblés par ses policies.
- Les fonctions non publiques voient EXECUTE retiré à PUBLIC.
*/

-- ============ PROFILES ============
DROP POLICY IF EXISTS "profiles select own or admin" ON public.profiles;
CREATE POLICY "profiles select own or admin" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles insert own" ON public.profiles;
CREATE POLICY "profiles insert own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles update own" ON public.profiles;
CREATE POLICY "profiles update own" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles delete principal" ON public.profiles;
CREATE POLICY "profiles delete principal" ON public.profiles
  FOR DELETE TO authenticated USING (public.is_admin_principal());

GRANT SELECT, INSERT ON public.profiles TO authenticated;
GRANT UPDATE (nom, prenoms, date_naissance, telephone, email, npi, nom_atelier, photo_url, documents_url, updated_at) ON public.profiles TO authenticated;
GRANT DELETE ON public.profiles TO authenticated;

-- ============ INTERVENTIONS ============
DROP POLICY IF EXISTS "interventions select own or admin" ON public.interventions;
CREATE POLICY "interventions select own or admin" ON public.interventions
  FOR SELECT TO authenticated USING (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "interventions insert validated tech" ON public.interventions;
CREATE POLICY "interventions insert validated tech" ON public.interventions
  FOR INSERT TO authenticated WITH CHECK (technician_id = auth.uid() AND public.is_technicien_valide());

DROP POLICY IF EXISTS "interventions update own or admin" ON public.interventions;
CREATE POLICY "interventions update own or admin" ON public.interventions
  FOR UPDATE TO authenticated USING (technician_id = auth.uid() OR public.is_admin())
  WITH CHECK (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "interventions delete own or principal" ON public.interventions;
CREATE POLICY "interventions delete own or principal" ON public.interventions
  FOR DELETE TO authenticated USING (technician_id = auth.uid() OR public.is_admin_principal());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.interventions TO authenticated;

-- ============ COMPTES CLIENTS ============
DROP POLICY IF EXISTS "comptes select own or admin" ON public.comptes_clients;
CREATE POLICY "comptes select own or admin" ON public.comptes_clients
  FOR SELECT TO authenticated USING (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "comptes insert own" ON public.comptes_clients;
CREATE POLICY "comptes insert own" ON public.comptes_clients
  FOR INSERT TO authenticated WITH CHECK (technician_id = auth.uid() AND public.is_technicien_valide());

DROP POLICY IF EXISTS "comptes update own" ON public.comptes_clients;
CREATE POLICY "comptes update own" ON public.comptes_clients
  FOR UPDATE TO authenticated USING (technician_id = auth.uid()) WITH CHECK (technician_id = auth.uid());

DROP POLICY IF EXISTS "comptes delete own" ON public.comptes_clients;
CREATE POLICY "comptes delete own" ON public.comptes_clients
  FOR DELETE TO authenticated USING (technician_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.comptes_clients TO authenticated;

-- ============ SIGNALEMENTS ============
DROP POLICY IF EXISTS "signalements insert public" ON public.signalements;
CREATE POLICY "signalements insert public" ON public.signalements
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "signalements select admin" ON public.signalements;
CREATE POLICY "signalements select admin" ON public.signalements
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "signalements update principal" ON public.signalements;
CREATE POLICY "signalements update principal" ON public.signalements
  FOR UPDATE TO authenticated USING (public.is_admin_principal()) WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "signalements delete principal" ON public.signalements;
CREATE POLICY "signalements delete principal" ON public.signalements
  FOR DELETE TO authenticated USING (public.is_admin_principal());

GRANT INSERT ON public.signalements TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.signalements TO authenticated;

-- ============ CARTES PRO ============
DROP POLICY IF EXISTS "cartes select own or admin" ON public.cartes_pro;
CREATE POLICY "cartes select own or admin" ON public.cartes_pro
  FOR SELECT TO authenticated USING (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "cartes write principal" ON public.cartes_pro;
CREATE POLICY "cartes write principal" ON public.cartes_pro
  FOR INSERT TO authenticated WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "cartes update principal" ON public.cartes_pro;
CREATE POLICY "cartes update principal" ON public.cartes_pro
  FOR UPDATE TO authenticated USING (public.is_admin_principal()) WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "cartes delete principal" ON public.cartes_pro;
CREATE POLICY "cartes delete principal" ON public.cartes_pro
  FOR DELETE TO authenticated USING (public.is_admin_principal());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cartes_pro TO authenticated;

-- ============ PAIEMENTS ============
DROP POLICY IF EXISTS "paiements select own or admin" ON public.paiements;
CREATE POLICY "paiements select own or admin" ON public.paiements
  FOR SELECT TO authenticated USING (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "paiements insert own" ON public.paiements;
CREATE POLICY "paiements insert own" ON public.paiements
  FOR INSERT TO authenticated WITH CHECK (technician_id = auth.uid());

DROP POLICY IF EXISTS "paiements update principal" ON public.paiements;
CREATE POLICY "paiements update principal" ON public.paiements
  FOR UPDATE TO authenticated USING (public.is_admin_principal()) WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "paiements delete principal" ON public.paiements;
CREATE POLICY "paiements delete principal" ON public.paiements
  FOR DELETE TO authenticated USING (public.is_admin_principal());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.paiements TO authenticated;

-- ============ CONTRATS ============
DROP POLICY IF EXISTS "contrats select own or admin" ON public.contrats;
CREATE POLICY "contrats select own or admin" ON public.contrats
  FOR SELECT TO authenticated USING (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "contrats insert own" ON public.contrats;
CREATE POLICY "contrats insert own" ON public.contrats
  FOR INSERT TO authenticated WITH CHECK (technician_id = auth.uid());

DROP POLICY IF EXISTS "contrats update own or principal" ON public.contrats;
CREATE POLICY "contrats update own or principal" ON public.contrats
  FOR UPDATE TO authenticated USING (technician_id = auth.uid() OR public.is_admin_principal())
  WITH CHECK (technician_id = auth.uid() OR public.is_admin_principal());

DROP POLICY IF EXISTS "contrats delete principal" ON public.contrats;
CREATE POLICY "contrats delete principal" ON public.contrats
  FOR DELETE TO authenticated USING (public.is_admin_principal());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contrats TO authenticated;

-- ============ MODELES DE CONTRAT ============
DROP POLICY IF EXISTS "modeles select authenticated" ON public.contrat_modeles;
CREATE POLICY "modeles select authenticated" ON public.contrat_modeles
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "modeles write principal" ON public.contrat_modeles;
CREATE POLICY "modeles write principal" ON public.contrat_modeles
  FOR INSERT TO authenticated WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "modeles update principal" ON public.contrat_modeles;
CREATE POLICY "modeles update principal" ON public.contrat_modeles
  FOR UPDATE TO authenticated USING (public.is_admin_principal()) WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "modeles delete principal" ON public.contrat_modeles;
CREATE POLICY "modeles delete principal" ON public.contrat_modeles
  FOR DELETE TO authenticated USING (public.is_admin_principal());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contrat_modeles TO authenticated;

-- ============ NOTIFICATIONS ============
DROP POLICY IF EXISTS "notifications select own" ON public.notifications;
CREATE POLICY "notifications select own" ON public.notifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications insert authenticated" ON public.notifications;
CREATE POLICY "notifications insert authenticated" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "notifications update own" ON public.notifications;
CREATE POLICY "notifications update own" ON public.notifications
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications delete own" ON public.notifications;
CREATE POLICY "notifications delete own" ON public.notifications
  FOR DELETE TO authenticated USING (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;

-- ============ JOURNAL D'ACTIVITE ============
DROP POLICY IF EXISTS "logs insert self" ON public.activity_logs;
CREATE POLICY "logs insert self" ON public.activity_logs
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

DROP POLICY IF EXISTS "logs select admin" ON public.activity_logs;
CREATE POLICY "logs select admin" ON public.activity_logs
  FOR SELECT TO authenticated USING (public.is_admin());

GRANT SELECT, INSERT ON public.activity_logs TO authenticated;

-- ============ PARAMETRES ============
DROP POLICY IF EXISTS "settings read all" ON public.app_settings;
CREATE POLICY "settings read all" ON public.app_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "settings write principal" ON public.app_settings;
CREATE POLICY "settings write principal" ON public.app_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "settings update principal" ON public.app_settings;
CREATE POLICY "settings update principal" ON public.app_settings
  FOR UPDATE TO authenticated USING (public.is_admin_principal()) WITH CHECK (public.is_admin_principal());

DROP POLICY IF EXISTS "settings delete principal" ON public.app_settings;
CREATE POLICY "settings delete principal" ON public.app_settings
  FOR DELETE TO authenticated USING (public.is_admin_principal());

GRANT SELECT ON public.app_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;

-- otp_codes : aucune policy, aucun grant (accès uniquement via fonctions)

-- ============ FONCTIONS SERVEUR ============

-- Suivi client public : numéro de suivi + code confidentiel
CREATE OR REPLACE FUNCTION public.track_intervention(p_tracking text, p_code text)
RETURNS TABLE (
  tracking_number text,
  atelier_nom text,
  technicien_nom text,
  marque text,
  modele text,
  date_depot date,
  diagnostic text,
  statut text,
  prix_estime numeric,
  avance numeric,
  reste_a_payer numeric,
  updated_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE AS $$
BEGIN
  RETURN QUERY
  SELECT i.tracking_number,
         COALESCE(p.nom_atelier, 'APRTPCoB Bassila'),
         i.technicien_nom,
         i.marque, i.modele, i.date_depot, i.diagnostic, i.statut,
         i.prix_estime, i.avance, i.reste_a_payer, i.updated_at
    FROM public.interventions i
    LEFT JOIN public.profiles p ON p.id = i.technician_id
   WHERE i.tracking_number = p_tracking
     AND i.code_confidentiel = p_code;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.track_intervention(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.track_intervention(text, text) TO anon, authenticated;

-- Emission d'un code OTP (retourné pour démonstration ; en production envoyé par SMS/e-mail)
CREATE OR REPLACE FUNCTION public.create_otp(p_canal text DEFAULT 'email')
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  code text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;
  code := lpad((floor(random() * 1000000))::int::text, 6, '0');
  INSERT INTO public.otp_codes (user_id, code_hash, canal, expires_at)
  VALUES (auth.uid(), encode(sha256(code::bytea), 'hex'), p_canal, now() + interval '10 minutes');
  RETURN code;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_otp(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_otp(text) TO authenticated;

-- Vérification d'un code OTP
CREATE OR REPLACE FUNCTION public.verify_otp(p_code text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  ok boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.otp_codes
     WHERE user_id = auth.uid()
       AND code_hash = encode(sha256(p_code::bytea), 'hex')
       AND consumed = false
       AND expires_at > now()
  ) INTO ok;
  IF ok THEN
    UPDATE public.otp_codes
       SET consumed = true
     WHERE user_id = auth.uid()
       AND code_hash = encode(sha256(p_code::bytea), 'hex')
       AND consumed = false
       AND expires_at > now();
  END IF;
  RETURN ok;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.verify_otp(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_otp(text) TO authenticated;

-- Le premier compte peut revendiquer le rôle d'administrateur principal
CREATE OR REPLACE FUNCTION public.setup_admin_principal()
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  admin_count int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;
  SELECT count(*) INTO admin_count FROM public.profiles WHERE role = 'admin_principal';
  IF admin_count > 0 THEN
    RETURN false;
  END IF;
  UPDATE public.profiles
     SET role = 'admin_principal', statut_validation = 'valide', updated_at = now()
   WHERE id = auth.uid();
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.setup_admin_principal() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.setup_admin_principal() TO authenticated;

-- Changement de statut (validation/refus/suspension) : admin principal uniquement
CREATE OR REPLACE FUNCTION public.admin_set_profile_status(p_id uuid, p_statut text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_principal() THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;
  IF p_statut NOT IN ('en_attente','valide','refuse','suspendu') THEN
    RAISE EXCEPTION 'Statut invalide';
  END IF;
  UPDATE public.profiles SET statut_validation = p_statut, updated_at = now() WHERE id = p_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_set_profile_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_profile_status(uuid, text) TO authenticated;

-- Changement de rôle : admin principal uniquement
CREATE OR REPLACE FUNCTION public.admin_set_profile_role(p_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_principal() THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;
  IF p_role NOT IN ('technicien','client','admin_principal','admin_junior') THEN
    RAISE EXCEPTION 'Rôle invalide';
  END IF;
  UPDATE public.profiles SET role = p_role, updated_at = now() WHERE id = p_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_set_profile_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_profile_role(uuid, text) TO authenticated;

-- Journalisation
CREATE OR REPLACE FUNCTION public.log_activity(p_action text, p_details text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.activity_logs (user_id, action, details)
  VALUES (auth.uid(), p_action, p_details);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.log_activity(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_activity(text, text) TO authenticated;

-- Données de démonstration pour le technicien courant
CREATE OR REPLACE FUNCTION public.seed_demo_data()
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  tname text;
  counter int := 0;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;
  SELECT COALESCE(prenoms || ' ' || nom, 'Technicien APC') INTO tname FROM public.profiles WHERE id = uid;
  IF NOT EXISTS (SELECT 1 FROM public.interventions WHERE technician_id = uid) THEN
    INSERT INTO public.interventions (technician_id, client_nom, client_telephone, marque, modele, imei, etat_general, description_panne, accessoires, date_depot, diagnostic, travail_effectue, prix_estime, avance, reste_a_payer, statut, technicien_nom, code_confidentiel)
    VALUES
      (uid, 'Alabi Rachidi', '01 97 88 12 34', 'Tecno', 'Spark 10', '356789104512332', 'Bon état', 'Écran cassé', 'Chargeur, coque', CURRENT_DATE - 12, 'Écran fissuré, tactile fonctionnel', 'Remplacement écran', 12000, 6000, 6000, 'disponible_retrait', tname, '4821'),
      (uid, 'Moussa Ibrahim', '01 96 45 78 90', 'Samsung', 'Galaxy A12', '351245678912345', 'Rayures légères', 'Ne charge plus', 'Aucun', CURRENT_DATE - 6, 'Connecteur de charge oxydé', 'Nettoyage et remplacement connecteur', 8000, 8000, 0, 'telephone_retire', tname, '1593'),
      (uid, 'Kossi Adjallé', '01 97 33 21 55', 'Infinix', 'Hot 12', '359876543210987', 'État moyen', 'Batterie se décharge vite', 'Chargeur', CURRENT_DATE - 2, 'Batterie défectueuse', 'Remplacement batterie', 6500, 2000, 4500, 'reparation_en_cours', tname, '7702'),
      (uid, 'Fatou Sanda', '01 94 11 22 33', 'iPhone', '11', '353098765432109', 'Bon état', 'Micro ne fonctionne pas', 'Aucun', CURRENT_DATE - 1, NULL, NULL, 15000, 0, 15000, 'en_diagnostic', tname, '3341');
    GET DIAGNOSTICS counter = ROW_COUNT;
  END IF;
  RETURN counter;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.seed_demo_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_demo_data() TO authenticated;

-- ============ STOCKAGE ============
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "documents insert own folder" ON storage.objects;
CREATE POLICY "documents insert own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "documents select own folder" ON storage.objects;
CREATE POLICY "documents select own folder" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'documents' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin()));

DROP POLICY IF EXISTS "documents delete own folder" ON storage.objects;
CREATE POLICY "documents delete own folder" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

GRANT SELECT, INSERT, DELETE ON storage.objects TO authenticated;

-- Paramètres par défaut
INSERT INTO public.app_settings (key, value) VALUES
  ('contact_1', '01 97 15 10 40'),
  ('contact_2', '01 97 52 08 96'),
  ('localisation', 'Bassila, Départements du Donga, Bénin'),
  ('prix_carte_pro', '1125'),
  ('devise', 'FCFA')
ON CONFLICT (key) DO NOTHING;

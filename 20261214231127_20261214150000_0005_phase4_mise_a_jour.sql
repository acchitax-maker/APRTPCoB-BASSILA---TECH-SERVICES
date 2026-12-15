/*
# Phase 4 : profils enrichis, déblocages, corrections de factures, signatures de contrats

1. Tables modifiées (aucune suppression, aucune perte de données)
- `profiles` : ajout de `arrondissement` (Bassila, Manigri, Alédjo, Pénéssoulou), `quartier` (distinct de l'arrondissement),
  `workshop_address`, `workshop_latitude`, `workshop_longitude` (position GPS facultative de l'atelier).
- `interventions` : ajout de `invoice_version` (numéro de version du reçu/facture, 1 à la création) et `correction_reason` (raison de la dernière correction).
- `contrats` : ajout de `admin_signature` (image de signature bleue de l'admin principal, en data URL),
  `signed_at` (date de signature), `signed_by` (admin signataire), `signed_by_name`, `statut_signature` ('non_signe'/'signe').

2. Nouvelles tables
- `deblocages` : interventions de déblocage (dossier unique DBG-AAAA-NNNN, client, téléphone, type de déblocage
  parmi réseau/opérateur, restriction logicielle autorisée, récupération de compte avec preuve, autre intervention autorisée ;
  montants, statuts dédiés). Aucun outil de contournement de sécurité d'appareil n'est stocké ni fourni.
- `intervention_corrections` : archive de chaque correction de facture (ancien/nouveau contenu, raison, date, administrateur responsable).
  Le reçu original n'est jamais modifié silencieusement : une nouvelle version est créée.

3. Fonctions serveur
- `generate_dossier_number()` : numéro de dossier unique DBG-AAAA-NNNN (défaut de `deblocages.dossier_number`).
- `admin_corriger_intervention(...)` : réservée à l'admin principal. Met à jour une intervention en incrémentant la version,
  enregistre la raison, archive l'ancien et le nouvel état dans `intervention_corrections` et journalise. L'admin junior ne peut pas l'appeler.

4. Protection des champs sensibles
- Trigger `trg_guard_profile_protected_fields` : un technicien ne peut plus modifier lui-même son NPI, sa date de naissance,
  ses documents, son statut ou son rôle. Seul l'administrateur principal passe (fonction de vérification dédiée).

5. Sécurité
- RLS activé sur `deblocages` et `intervention_corrections`.
- `deblocages` : le technicien ne voit que ses dossiers ; les admins (principal + junior) les consultent tous ; écriture par le propriétaire.
- `intervention_corrections` : lecture par les admins uniquement ; l'écriture passe exclusivement par la fonction serveur.
- Grants minimums pour `authenticated` sur les nouvelles tables et les nouvelles colonnes de `profiles`.
*/

-- ============ 1. PROFILES : LOCALISATION ET ARRONDISSEMENT ============
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS arrondissement text,
  ADD COLUMN IF NOT EXISTS quartier text,
  ADD COLUMN IF NOT EXISTS workshop_address text,
  ADD COLUMN IF NOT EXISTS workshop_latitude numeric(9,6),
  ADD COLUMN IF NOT EXISTS workshop_longitude numeric(9,6);

-- ============ 2. INTERVENTIONS : VERSIONS DE FACTURE ============
ALTER TABLE public.interventions
  ADD COLUMN IF NOT EXISTS invoice_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS correction_reason text;

-- ============ 3. CONTRATS : SIGNATURE ADMIN PRINCIPAL ============
ALTER TABLE public.contrats
  ADD COLUMN IF NOT EXISTS admin_signature text,
  ADD COLUMN IF NOT EXISTS signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS signed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS signed_by_name text,
  ADD COLUMN IF NOT EXISTS statut_signature text NOT NULL DEFAULT 'non_signe';

-- ============ 4. DEBLOCAGES ============
CREATE OR REPLACE FUNCTION public.generate_dossier_number()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  new_num text;
  max_seq int;
BEGIN
  SELECT COALESCE(MAX(NULLIF(split_part(dossier_number, '-', 3), ''))::int, 0) + 1
    INTO max_seq
    FROM public.deblocages
   WHERE dossier_number LIKE 'DBG-' || to_char(now(), 'YYYY') || '-%';
  new_num := 'DBG-' || to_char(now(), 'YYYY') || '-' || lpad(COALESCE(max_seq, 1)::text, 4, '0');
  IF EXISTS (SELECT 1 FROM public.deblocages WHERE dossier_number = new_num) THEN
    new_num := 'DBG-' || to_char(now(), 'YYYY') || '-' || upper(substr(md5(random()::text), 1, 6));
  END IF;
  RETURN new_num;
END;
$$;

CREATE TABLE IF NOT EXISTS public.deblocages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  dossier_number text UNIQUE NOT NULL DEFAULT public.generate_dossier_number(),
  client_nom text NOT NULL,
  client_telephone text NOT NULL,
  client_contact_secondaire text,
  marque text NOT NULL,
  modele text NOT NULL,
  imei text,
  etat_general text,
  description_probleme text NOT NULL,
  type_deblocage text NOT NULL CHECK (type_deblocage IN ('reseau_operateur','restriction_logicielle','recuperation_compte','autre')),
  description_demande text,
  justificatif_url text,
  cout numeric(12,2) NOT NULL DEFAULT 0,
  avance numeric(12,2) NOT NULL DEFAULT 0,
  reste_a_payer numeric(12,2) NOT NULL DEFAULT 0,
  date_depot date NOT NULL DEFAULT CURRENT_DATE,
  statut text NOT NULL DEFAULT 'nouveau_dossier' CHECK (statut IN (
    'nouveau_dossier','en_examen','intervention_en_cours','en_attente',
    'intervention_terminee','client_informe','telephone_retire'
  )),
  technicien_nom text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deblocages_tech ON public.deblocages(technician_id);
CREATE INDEX IF NOT EXISTS idx_deblocages_dossier ON public.deblocages(dossier_number);

-- ============ 5. CORRECTIONS DE FACTURES ============
CREATE TABLE IF NOT EXISTS public.intervention_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  version integer NOT NULL,
  correction_reason text NOT NULL,
  anciennes_valeurs jsonb NOT NULL DEFAULT '{}',
  nouvelles_valeurs jsonb NOT NULL DEFAULT '{}',
  corrected_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  corrected_by_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.admin_corriger_intervention(
  p_intervention_id uuid,
  p_client_nom text,
  p_client_telephone text,
  p_marque text,
  p_modele text,
  p_description_panne text,
  p_date_depot date,
  p_prix numeric,
  p_avance numeric,
  p_statut text,
  p_raison text
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  old_row public.interventions;
  new_version integer;
  admin_name text;
BEGIN
  IF NOT public.is_admin_principal() THEN
    RAISE EXCEPTION 'Seul l''administrateur principal peut corriger une facture';
  END IF;
  IF p_raison IS NULL OR length(trim(p_raison)) < 5 THEN
    RAISE EXCEPTION 'La raison de la correction est obligatoire';
  END IF;
  SELECT * INTO old_row FROM public.interventions WHERE id = p_intervention_id;
  IF old_row.id IS NULL THEN
    RAISE EXCEPTION 'Intervention introuvable';
  END IF;
  SELECT COALESCE(prenoms || ' ' || nom, 'Administrateur') INTO admin_name FROM public.profiles WHERE id = auth.uid();
  new_version := COALESCE(old_row.invoice_version, 1) + 1;

  UPDATE public.interventions SET
    client_nom = p_client_nom,
    client_telephone = p_client_telephone,
    marque = p_marque,
    modele = p_modele,
    description_panne = p_description_panne,
    date_depot = p_date_depot,
    prix_estime = p_prix,
    reste_a_payer = GREATEST(0, p_prix - p_avance),
    avance = p_avance,
    statut = p_statut,
    invoice_version = new_version,
    correction_reason = p_raison,
    updated_at = now()
  WHERE id = p_intervention_id;

  INSERT INTO public.intervention_corrections (
    intervention_id, version, correction_reason, anciennes_valeurs, nouvelles_valeurs, corrected_by, corrected_by_name
  ) VALUES (
    p_intervention_id, new_version, p_raison, to_jsonb(old_row), 
    (SELECT to_jsonb(x) FROM public.interventions x WHERE x.id = p_intervention_id),
    auth.uid(), admin_name
  );

  INSERT INTO public.activity_logs (user_id, action, details)
  VALUES (auth.uid(), 'facture_corrigee', 'Version ' || new_version || ' - ' || old_row.tracking_number || ' : ' || p_raison);

  RETURN new_version;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_corriger_intervention(uuid, text, text, text, text, text, date, numeric, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_corriger_intervention(uuid, text, text, text, text, text, date, numeric, numeric, text, text) TO authenticated;

-- ============ 6. PROTECTION DES CHAMPS SENSIBLES DU PROFIL ============
CREATE OR REPLACE FUNCTION public.guard_profile_protected_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_admin_principal() THEN
    RETURN new;
  END IF;
  IF (new.npi IS DISTINCT FROM old.npi)
    OR (new.date_naissance IS DISTINCT FROM old.date_naissance)
    OR (new.documents_url IS DISTINCT FROM old.documents_url)
    OR (new.carte_pro_url IS DISTINCT FROM old.carte_pro_url)
    OR (new.statut_validation IS DISTINCT FROM old.statut_validation)
    OR (new.role IS DISTINCT FROM old.role) THEN
    RAISE EXCEPTION 'Champs protégés : toute correction doit passer par une demande à l''administrateur principal.';
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_protected_fields ON public.profiles;
CREATE TRIGGER trg_guard_profile_protected_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_protected_fields();

-- ============ 7. RLS : DEBLOCAGES ============
ALTER TABLE public.deblocages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "deblocages select own or admin" ON public.deblocages;
CREATE POLICY "deblocages select own or admin" ON public.deblocages
  FOR SELECT TO authenticated USING (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "deblocages insert own" ON public.deblocages;
CREATE POLICY "deblocages insert own" ON public.deblocages
  FOR INSERT TO authenticated WITH CHECK (technician_id = auth.uid() AND public.is_technicien_valide());

DROP POLICY IF EXISTS "deblocages update own or admin" ON public.deblocages;
CREATE POLICY "deblocages update own or admin" ON public.deblocages
  FOR UPDATE TO authenticated USING (technician_id = auth.uid() OR public.is_admin())
  WITH CHECK (technician_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "deblocages delete own" ON public.deblocages;
CREATE POLICY "deblocages delete own" ON public.deblocages
  FOR DELETE TO authenticated USING (technician_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.deblocages TO authenticated;

-- ============ 8. RLS : CORRECTIONS ============
ALTER TABLE public.intervention_corrections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "corrections select admin" ON public.intervention_corrections;
CREATE POLICY "corrections select admin" ON public.intervention_corrections
  FOR SELECT TO authenticated USING (public.is_admin());

GRANT SELECT ON public.intervention_corrections TO authenticated;

-- ============ 9. GRANTS SUR LES COLONNES EXISTANTES ============
GRANT SELECT, INSERT ON public.profiles TO authenticated;
GRANT UPDATE (nom, prenoms, telephone, email, nom_atelier, photo_url, arrondissement, quartier, workshop_address, workshop_latitude, workshop_longitude, updated_at) ON public.profiles TO authenticated;
GRANT DELETE ON public.profiles TO authenticated;
GRANT UPDATE (invoice_version, correction_reason) ON public.interventions TO authenticated;
GRANT UPDATE (admin_signature, signed_at, signed_by, signed_by_name, statut_signature, signature_nom) ON public.contrats TO authenticated;

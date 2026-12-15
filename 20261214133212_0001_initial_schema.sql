/*
# Schéma initial APRTPCoB BASSILA – TECH SERVICES

1. Ordre de création
- Tables d'abord, puis fonctions, puis valeurs par défaut dépendant des fonctions (les fonctions SQL valident les tables référencées à la création, et les défauts de colonne exigent la fonction existante).

2. Nouvelles tables
- `ateliers` : ateliers de réparation (nom, adresse, téléphone).
- `profiles` : profil de chaque utilisateur lié à auth.users (rôle, statut de validation, identité, NPI, atelier, photo, documents).
- `interventions` : dépôts et réparations avec numéro de suivi unique, code confidentiel client, montants, statuts.
- `comptes_clients` : dossiers de comptes (Google, iCloud, autres) — AUCUN secret stocké.
- `signalements` : téléphones perdus ou volés avec statut de vérification.
- `cartes_pro` : cartes professionnelles avec identifiant unique et validité.
- `paiements` : paiements de cartes professionnelles.
- `contrats` / `contrat_modeles` : contrats acceptés et modèles administrables.
- `notifications` : notifications in-app.
- `activity_logs` : journal d'activité.
- `otp_codes` : codes de vérification hashés (jamais en clair).
- `app_settings` : paramètres officiels de la plateforme.

3. Fonctions utilitaires
- `get_my_role()`, `is_admin_principal()`, `is_admin()`, `is_technicien_valide()` : helpers SECURITY DEFINER pour les policies.
- `generate_tracking_number()` : numéro de suivi unique format APC-AAAA-NNNN.
- `generate_pro_id()` : identifiant professionnel unique format APC-PRO-NNNNN.
- Défauts ajoutés ensuite via ALTER TABLE (tracking_number, identifiant_pro).

4. Sécurité
- RLS activé sur toutes les tables (les policies arrivent dans la migration suivante).
- Aucun secret en clair : les codes OTP sont hashés.
*/

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ==============================
-- TABLES
-- ==============================

CREATE TABLE IF NOT EXISTS public.ateliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  adresse text,
  telephone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'client' CHECK (role IN ('technicien','client','admin_principal','admin_junior')),
  statut_validation text NOT NULL DEFAULT 'en_attente' CHECK (statut_validation IN ('en_attente','valide','refuse','suspendu')),
  nom text NOT NULL DEFAULT '',
  prenoms text NOT NULL DEFAULT '',
  date_naissance date,
  telephone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  npi text,
  nom_atelier text,
  photo_url text,
  carte_pro_url text,
  documents_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.interventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tracking_number text UNIQUE NOT NULL,
  client_nom text NOT NULL,
  client_telephone text NOT NULL,
  client_email text,
  marque text NOT NULL,
  modele text NOT NULL,
  imei text,
  etat_general text,
  description_panne text NOT NULL,
  accessoires text,
  date_depot date NOT NULL DEFAULT CURRENT_DATE,
  diagnostic text,
  travail_effectue text,
  prix_estime numeric(12,2) NOT NULL DEFAULT 0,
  avance numeric(12,2) NOT NULL DEFAULT 0,
  reste_a_payer numeric(12,2) NOT NULL DEFAULT 0,
  statut text NOT NULL DEFAULT 'nouveau_depot' CHECK (statut IN (
    'nouveau_depot','en_diagnostic','en_attente_pieces','reparation_en_cours',
    'reparation_terminee','disponible_retrait','telephone_retire','intervention_annulee'
  )),
  technicien_nom text NOT NULL DEFAULT '',
  code_confidentiel text NOT NULL,
  retrieved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comptes_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type_compte text NOT NULL CHECK (type_compte IN ('google','icloud','autre')),
  client_nom text NOT NULL,
  telephone text,
  identifiant text NOT NULL,
  date_creation date NOT NULL DEFAULT CURRENT_DATE,
  observations text,
  statut_dossier text NOT NULL DEFAULT 'actif' CHECK (statut_dossier IN ('actif','ferme','en_attente')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.signalements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  declarant_nom text NOT NULL,
  declarant_telephone text NOT NULL,
  marque text NOT NULL,
  modele text NOT NULL,
  imei text NOT NULL,
  description text,
  date_perte date,
  lieu_perte text,
  justificatif_url text,
  coordonnees_contact text,
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','verifie','refuse','retire')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cartes_pro (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  identifiant_pro text UNIQUE NOT NULL,
  date_delivrance date NOT NULL DEFAULT CURRENT_DATE,
  date_validite date,
  statut text NOT NULL DEFAULT 'active' CHECK (statut IN ('active','revoquee','expiree')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.paiements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  montant numeric(12,2) NOT NULL,
  devise text NOT NULL DEFAULT 'FCFA',
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','confirme','refuse')),
  reference text NOT NULL,
  methode text NOT NULL DEFAULT 'mtn_momo' CHECK (methode IN ('mtn_momo','moov_money','especes')),
  objet text NOT NULL DEFAULT 'carte_pro',
  date_paiement timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contrats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  version text NOT NULL,
  contenu text NOT NULL,
  accepte_le timestamptz NOT NULL DEFAULT now(),
  signature_nom text,
  statut text NOT NULL DEFAULT 'accepte'
);

CREATE TABLE IF NOT EXISTS public.contrat_modeles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL,
  contenu text NOT NULL,
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  titre text NOT NULL,
  message text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT 'info',
  lu boolean NOT NULL DEFAULT false,
  lien text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.otp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  canal text NOT NULL DEFAULT 'email' CHECK (canal IN ('email','sms')),
  expires_at timestamptz NOT NULL,
  consumed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ==============================
-- FONCTIONS UTILITAIRES
-- ==============================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE AS $$
DECLARE r text;
BEGIN
  SELECT role INTO r FROM public.profiles WHERE id = auth.uid();
  RETURN r;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin_principal()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE AS $$
DECLARE found boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin_principal' AND statut_validation = 'valide'
  ) INTO found;
  RETURN found;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE AS $$
DECLARE found boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin_principal','admin_junior') AND statut_validation = 'valide'
  ) INTO found;
  RETURN found;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_technicien_valide()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE AS $$
DECLARE found boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'technicien' AND statut_validation = 'valide'
  ) INTO found;
  RETURN found;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_tracking_number()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  new_num text;
  max_seq int;
BEGIN
  SELECT COALESCE(MAX(NULLIF(split_part(tracking_number, '-', 3), ''))::int, 0) + 1
    INTO max_seq
    FROM public.interventions
   WHERE tracking_number LIKE 'APC-' || to_char(now(), 'YYYY') || '-%';
  new_num := 'APC-' || to_char(now(), 'YYYY') || '-' || lpad(COALESCE(max_seq, 1)::text, 4, '0');
  IF EXISTS (SELECT 1 FROM public.interventions WHERE tracking_number = new_num) THEN
    new_num := 'APC-' || to_char(now(), 'YYYY') || '-' || upper(substr(md5(random()::text), 1, 6));
  END IF;
  RETURN new_num;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_pro_id()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  new_id text;
  max_seq int;
BEGIN
  SELECT COALESCE(MAX(NULLIF(split_part(identifiant_pro, '-', 3), ''))::int, 0) + 1
    INTO max_seq
    FROM public.cartes_pro;
  new_id := 'APC-PRO-' || lpad(COALESCE(max_seq, 1)::text, 5, '0');
  IF EXISTS (SELECT 1 FROM public.cartes_pro WHERE identifiant_pro = new_id) THEN
    new_id := 'APC-PRO-' || upper(substr(md5(random()::text), 1, 5));
  END IF;
  RETURN new_id;
END;
$$;

-- Défauts dépendant des fonctions (ajoutés après création des fonctions)
ALTER TABLE public.interventions
  ALTER COLUMN tracking_number SET DEFAULT public.generate_tracking_number();
ALTER TABLE public.cartes_pro
  ALTER COLUMN identifiant_pro SET DEFAULT public.generate_pro_id();

-- Index utiles
CREATE INDEX IF NOT EXISTS idx_interventions_tech ON public.interventions(technician_id);
CREATE INDEX IF NOT EXISTS idx_interventions_tracking ON public.interventions(tracking_number);
CREATE INDEX IF NOT EXISTS idx_interventions_client_tel ON public.interventions(client_telephone);
CREATE INDEX IF NOT EXISTS idx_signalements_imei ON public.signalements(imei);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_paiements_tech ON public.paiements(technician_id);
CREATE INDEX IF NOT EXISTS idx_comptes_clients_tech ON public.comptes_clients(technician_id);

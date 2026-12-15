/*
# Module cartes professionnelles : vérification publique, paiement verrouillé, stockage PDF

1. Nouvelle fonction RPC publique
- `verify_carte(p_identifiant)` : vérification publique d'une carte par son identifiant professionnel (celui encodé dans le QR code).
  Renvoie UNIQUEMENT les champs publics : nom, prénoms, atelier, identifiant pro, statut de la carte, date de validité, photo si présente.
  Ne renvoie JAMAIS le NPI, le téléphone, l'e-mail ni les documents.
- EXECUTE accordé à anon et authenticated (le scan du QR se fait sans connexion).

2. Fonction serveur de paiement
- `confirmer_paiement_carte(p_reference)` : l'admin principal confirme officiellement un paiement 'en_attente'.
  Vérifie le rôle côté serveur (is_admin_principal) : un technicien ne peut pas s'auto-confirmer.
- `requester_paiement_carte(p_methode)` : le technicien déclare sa volonté de payer (statut en_attente, référence générée côté serveur).

3. Stockage
- Bucket privé `cartes-pro` pour les PDF de cartes générés : chaque fichier sous `<technician_id>/`.
- Policies : le technicien lit uniquement ses propres cartes ; l'admin principal lit tout ; l'admin principal écrit.

4. Tables
- `cartes_pro` : nouvelle colonne `pdf_path` (chemin du PDF dans le bucket) ; index unique partiel garantissant UNE SEULE carte active par technicien.

5. Grants
- service_role et authenticated reçoivent les privilèges nécessaires sur cartes_pro (pdf_path).
*/

-- ============ 1. VÉRIFICATION PUBLIQUE (QR) ============
CREATE OR REPLACE FUNCTION public.verify_carte(p_identifiant text)
RETURNS TABLE (
  nom text,
  prenoms text,
  nom_atelier text,
  identifiant_pro text,
  statut text,
  date_validite date,
  date_delivrance date,
  photo_url text
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE AS $$
BEGIN
  RETURN QUERY
  SELECT pr.nom, pr.prenoms, pr.nom_atelier, c.identifiant_pro, c.statut, c.date_validite, c.date_delivrance, pr.photo_url
    FROM public.cartes_pro c
    JOIN public.profiles pr ON pr.id = c.technician_id
   WHERE c.identifiant_pro = p_identifiant
   ORDER BY c.created_at DESC
   LIMIT 1;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.verify_carte(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_carte(text) TO anon, authenticated;

-- ============ 2. PAIEMENTS CÔTÉ SERVEUR ============
-- Le technicien demande à payer sa carte (crée un paiement en attente)
CREATE OR REPLACE FUNCTION public.requester_paiement_carte(p_methode text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  ref text;
  existing text;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;
  IF p_methode NOT IN ('mtn_momo','moov_money') THEN
    RAISE EXCEPTION 'Méthode de paiement invalide';
  END IF;
  -- Un seul paiement en attente à la fois
  SELECT reference INTO existing FROM public.paiements
   WHERE technician_id = uid AND objet = 'carte_pro' AND statut = 'en_attente'
   LIMIT 1;
  IF existing IS NOT NULL THEN
    RETURN existing;
  END IF;
  ref := 'PAY-' || upper(substr(md5(uid::text || clock_timestamp()::text), 1, 10));
  INSERT INTO public.paiements (technician_id, montant, statut, reference, methode, objet)
  VALUES (uid, 1125, 'en_attente', ref, p_methode, 'carte_pro');
  RETURN ref;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.requester_paiement_carte(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.requester_paiement_carte(text) TO authenticated;

-- Seul l'admin principal confirme un paiement (vérification côté serveur)
CREATE OR REPLACE FUNCTION public.confirmer_paiement_carte(p_reference text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target uuid;
  already boolean;
BEGIN
  IF NOT public.is_admin_principal() THEN
    RAISE EXCEPTION 'Seul l''administrateur principal peut confirmer un paiement';
  END IF;
  SELECT technician_id, (statut = 'confirme') INTO target, already
    FROM public.paiements WHERE reference = p_reference AND objet = 'carte_pro';
  IF target IS NULL THEN
    RAISE EXCEPTION 'Paiement introuvable';
  END IF;
  IF already THEN
    RETURN true;
  END IF;
  UPDATE public.paiements SET statut = 'confirme' WHERE reference = p_reference AND objet = 'carte_pro';
  INSERT INTO public.notifications (user_id, titre, message, type)
  VALUES (target, 'Paiement confirmé', 'Votre paiement pour la carte professionnelle a été confirmé. Votre carte peut maintenant être générée.', 'success');
  INSERT INTO public.activity_logs (user_id, action, details)
  VALUES (auth.uid(), 'paiement_carte_confirme', p_reference);
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.confirmer_paiement_carte(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmer_paiement_carte(text) TO authenticated;

-- ============ 3. STOCKAGE DES PDF DE CARTES ============
INSERT INTO storage.buckets (id, name, public)
VALUES ('cartes-pro', 'cartes-pro', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "cartes-pro read owner" ON storage.objects;
CREATE POLICY "cartes-pro read owner" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'cartes-pro' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin()));

DROP POLICY IF EXISTS "cartes-pro write admin" ON storage.objects;
CREATE POLICY "cartes-pro write admin" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'cartes-pro' AND public.is_admin_principal());

DROP POLICY IF EXISTS "cartes-pro delete admin" ON storage.objects;
CREATE POLICY "cartes-pro delete admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'cartes-pro' AND public.is_admin_principal());

GRANT SELECT, INSERT, DELETE ON storage.objects TO authenticated;

-- ============ 4. COLONNE PDF + ANTI-DOUBLON ============
ALTER TABLE public.cartes_pro ADD COLUMN IF NOT EXISTS pdf_path text;

-- Une seule carte ACTIVE par technicien
DROP INDEX IF EXISTS idx_cartes_pro_one_active;
CREATE UNIQUE INDEX idx_cartes_pro_one_active
  ON public.cartes_pro (technician_id)
  WHERE statut = 'active';

-- ============ 5. GRANTS ============
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cartes_pro TO authenticated;

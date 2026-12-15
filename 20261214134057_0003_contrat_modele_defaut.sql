/*
# Modèle de contrat par défaut

1. Données
- Insère un premier modèle de contrat professionnel (version v1) si aucun modèle actif n'existe.
- L'administrateur principal pourra le modifier et publier de nouvelles versions depuis son espace.

2. Sécurité
- Aucun changement : la table contrat_modeles a déjà ses policies RLS.
*/

INSERT INTO public.contrat_modeles (version, contenu, actif)
SELECT 'v1', $$CONTRAT PROFESSIONNEL DE REPARATION DE TELEPHONES PORTABLES

Entre l''APRTPCoB BASSILA (Association des Reparateurs de Telephones Portables de Bassila), ci-apres "l''Association", et le technicien soussigne, ci-apres "le Technicien".

Article 1 - Objet
Le present contrat encadre l''exercice des activites de maintenance et de reparation de telephones mobiles du Technicien au sein de son atelier, {atelier}, situe a {adresse}, joignable au {telephone}.

Article 2 - Engagements du Technicien
Le Technicien s''engage a : (a) exercer avec professionalite et honnetete ; (b) delivrer un recu pour chaque depot de telephone ; (c) proteger les donnees de ses clients ; (d) ne jamais conserver de mots de passe ou codes de securite appartenant a des clients ; (e) respecter les statuts et delais annonces sur la plateforme.

Article 3 - Carte professionnelle
Le Technicien reconnait que sa carte professionnelle reste la propriete de l''Association, qu''elle est personnelle et incessible, et qu''elle peut etre revokee en cas de manquement.

Article 4 - Responsabilite
Le Technicien reste seul responsable des reparations effectuees dans son atelier. L''Association n''est jamais partie au contrat de reparation conclu entre le Technicien et son client.

Article 5 - Confidentialite
Le Technicien s''engage a ne pas divulguer les informations personnelles des clients ni les donnees de la plateforme a des tiers non autorises.

Article 6 - Duree
Le present contrat prend effet a la date d''acceptation ci-dessous et demeure valable tant que le compte du Technicien est actif.

Fait a Bassila, le {date}, par le Technicien.$$::text, true
WHERE NOT EXISTS (SELECT 1 FROM public.contrat_modeles WHERE actif = true);

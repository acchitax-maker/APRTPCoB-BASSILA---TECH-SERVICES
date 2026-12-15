export type UserRole = 'technicien' | 'client' | 'admin_principal' | 'admin_junior';
export type ValidationStatus = 'en_attente' | 'valide' | 'refuse' | 'suspendu';

export const STATUTS_INTERVENTION = [
  'nouveau_depot',
  'en_diagnostic',
  'en_attente_pieces',
  'reparation_en_cours',
  'reparation_terminee',
  'disponible_retrait',
  'telephone_retire',
  'intervention_annulee',
] as const;
export type StatutIntervention = (typeof STATUTS_INTERVENTION)[number];

export const STATUT_LABELS: Record<StatutIntervention, string> = {
  nouveau_depot: 'Nouveau dépôt',
  en_diagnostic: 'En diagnostic',
  en_attente_pieces: 'En attente de pièces',
  reparation_en_cours: 'Réparation en cours',
  reparation_terminee: 'Réparation terminée',
  disponible_retrait: 'Disponible pour retrait',
  telephone_retire: 'Téléphone retiré',
  intervention_annulee: 'Intervention annulée',
};

export const STATUT_COLORS: Record<StatutIntervention, string> = {
  nouveau_depot: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  en_diagnostic: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  en_attente_pieces: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
  reparation_en_cours: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  reparation_terminee: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  disponible_retrait: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  telephone_retire: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  intervention_annulee: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
};

export type SignalementStatut = 'en_attente' | 'verifie' | 'refuse' | 'retire';

export const SIGNALEMENT_STATUT_LABELS: Record<SignalementStatut, string> = {
  en_attente: 'En attente de vérification',
  verifie: 'Validé',
  refuse: 'Refusé',
  retire: 'Retiré',
};

export const ARRONDISSEMENTS = ['Bassila', 'Manigri', 'Alédjo', 'Pénéssoulou'] as const;
export type Arrondissement = (typeof ARRONDISSEMENTS)[number];

export const STATUTS_DEBLOCAGE = [
  'nouveau_dossier',
  'en_examen',
  'intervention_en_cours',
  'en_attente',
  'intervention_terminee',
  'client_informe',
  'telephone_retire',
] as const;
export type StatutDeblocage = (typeof STATUTS_DEBLOCAGE)[number];

export const STATUT_DEBLOCAGE_LABELS: Record<StatutDeblocage, string> = {
  nouveau_dossier: 'Nouveau dossier',
  en_examen: 'En cours d\'examen',
  intervention_en_cours: 'Intervention en cours',
  en_attente: 'En attente',
  intervention_terminee: 'Intervention terminée',
  client_informe: 'Client informé',
  telephone_retire: 'Téléphone retiré',
};

export const STATUT_DEBLOCAGE_COLORS: Record<StatutDeblocage, string> = {
  nouveau_dossier: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  en_examen: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  intervention_en_cours: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  en_attente: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
  intervention_terminee: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  client_informe: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  telephone_retire: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
};

export const TYPES_DEBLOCAGE = [
  { value: 'reseau_operateur', label: 'Déblocage réseau ou opérateur' },
  { value: 'restriction_logicielle', label: 'Déblocage lié à une restriction logicielle autorisée' },
  { value: 'recuperation_compte', label: 'Récupération d\'accès à un compte avec preuve de propriété' },
  { value: 'autre', label: 'Autre intervention autorisée' },
] as const;
export type TypeDeblocage = (typeof TYPES_DEBLOCAGE)[number]['value'];

export interface Profile {
  id: string;
  role: UserRole;
  statut_validation: ValidationStatus;
  nom: string;
  prenoms: string;
  date_naissance: string | null;
  telephone: string;
  email: string;
  npi: string | null;
  nom_atelier: string | null;
  photo_url: string | null;
  documents_url: string | null;
  arrondissement: Arrondissement | null;
  quartier: string | null;
  workshop_address: string | null;
  workshop_latitude: number | null;
  workshop_longitude: number | null;
  created_at: string;
}

export interface Deblocage {
  id: string;
  technician_id: string;
  dossier_number: string;
  client_nom: string;
  client_telephone: string;
  client_contact_secondaire: string | null;
  marque: string;
  modele: string;
  imei: string | null;
  etat_general: string | null;
  description_probleme: string;
  type_deblocage: TypeDeblocage;
  description_demande: string | null;
  justificatif_url: string | null;
  cout: number;
  avance: number;
  reste_a_payer: number;
  date_depot: string;
  statut: StatutDeblocage;
  technicien_nom: string;
  created_at: string;
  updated_at: string;
}

export interface InterventionCorrection {
  id: string;
  intervention_id: string;
  version: number;
  correction_reason: string;
  anciennes_valeurs: Record<string, unknown>;
  nouvelles_valeurs: Record<string, unknown>;
  corrected_by: string | null;
  corrected_by_name: string | null;
  created_at: string;
}

export interface Intervention {
  id: string;
  technician_id: string;
  tracking_number: string;
  client_nom: string;
  client_telephone: string;
  client_email: string | null;
  marque: string;
  modele: string;
  imei: string | null;
  etat_general: string | null;
  description_panne: string;
  accessoires: string | null;
  date_depot: string;
  diagnostic: string | null;
  travail_effectue: string | null;
  prix_estime: number;
  avance: number;
  reste_a_payer: number;
  statut: StatutIntervention;
  technicien_nom: string;
  code_confidentiel: string;
  retrieved_at: string | null;
  invoice_version: number;
  correction_reason: string | null;
  created_at: string;
}

export interface CompteClient {
  id: string;
  technician_id: string;
  type_compte: 'google' | 'icloud' | 'autre';
  client_nom: string;
  telephone: string | null;
  identifiant: string;
  date_creation: string;
  observations: string | null;
  statut_dossier: 'actif' | 'ferme' | 'en_attente';
}

export interface Signalement {
  id: string;
  declarant_nom: string;
  declarant_telephone: string;
  marque: string;
  modele: string;
  imei: string;
  description: string | null;
  date_perte: string | null;
  lieu_perte: string | null;
  justificatif_url: string | null;
  coordonnees_contact: string | null;
  statut: SignalementStatut;
  created_at: string;
}

export interface CartePro {
  id: string;
  technician_id: string;
  identifiant_pro: string;
  date_delivrance: string;
  date_validite: string | null;
  statut: 'active' | 'revoquee' | 'expiree';
  pdf_path?: string | null;
}

export interface Paiement {
  id: string;
  technician_id: string;
  montant: number;
  devise: string;
  statut: 'en_attente' | 'confirme' | 'refuse';
  reference: string;
  methode: 'mtn_momo' | 'moov_money' | 'especes';
  objet: string;
  date_paiement: string;
}

export interface Contrat {
  id: string;
  technician_id: string;
  version: string;
  contenu: string;
  accepte_le: string;
  signature_nom: string | null;
  admin_signature: string | null;
  signed_at: string | null;
  signed_by: string | null;
  signed_by_name: string | null;
  statut_signature: 'non_signe' | 'signe';
}

export interface ContratModele {
  id: string;
  version: string;
  contenu: string;
  actif: boolean;
}

export interface Notification {
  id: string;
  user_id: string;
  titre: string;
  message: string;
  type: string;
  lu: boolean;
  lien: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string | null;
  action: string;
  details: string | null;
  created_at: string;
}

export interface TrackResult {
  tracking_number: string;
  atelier_nom: string;
  technicien_nom: string;
  marque: string;
  modele: string;
  date_depot: string;
  diagnostic: string | null;
  statut: StatutIntervention;
  prix_estime: number;
  avance: number;
  reste_a_payer: number;
  updated_at: string;
}

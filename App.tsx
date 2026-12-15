import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/lib/auth';
import { Spinner } from '@/components/ui';
import { HomePage } from '@/pages/Home';
import { LoginPage, RegisterTechnicienPage, ForgotPasswordPage } from '@/pages/Auth';
import { SuiviPage, SignalementPage, LegalPage } from '@/pages/Public';
import { TechnicienLayout, TechDashboard, TechInterventions, TechComptesClients, TechCarte, TechContrat } from '@/pages/Technicien';
import { TechProfil } from '@/pages/TechProfil';
import { TechDeblocages } from '@/pages/TechDeblocages';
import {
  AdminLayout, AdminStats, AdminInscriptions, AdminTechniciens, AdminInterventions,
  AdminSignalements, AdminCartes, AdminPaiements, AdminContrats, AdminJournaux, AdminParametres,
  AdminFactures, AdminAnnuaire, AdminDeblocages, AdminSignerContrats,
} from '@/pages/Admin';
import type { UserRole } from '@/lib/types';
import type { ReactNode } from 'react';

function Protected({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/connexion" replace />;
  if (!profile) return <Navigate to="/connexion" replace />;
  if (!roles.includes(profile.role)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg font-semibold text-slate-800 dark:text-slate-100">Accès non autorisé</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">Votre compte n'a pas accès à cette section.</p>
        <Link to="/" className="btn-primary">Retour à l'accueil</Link>
      </div>
    );
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/connexion" element={<LoginPage />} />
      <Route path="/mot-de-passe-oublie" element={<ForgotPasswordPage />} />
      <Route path="/inscription-technicien" element={<RegisterTechnicienPage />} />
      <Route path="/suivi" element={<SuiviPage />} />
      <Route path="/signalement" element={<SignalementPage />} />
      <Route path="/cgu" element={<LegalPage type="cgu" />} />
      <Route path="/confidentialite" element={<LegalPage type="confidentialite" />} />

      <Route path="/technicien" element={<Protected roles={['technicien']}><TechnicienLayout><TechDashboard /></TechnicienLayout></Protected>} />
      <Route path="/technicien/interventions" element={<Protected roles={['technicien']}><TechnicienLayout><TechInterventions /></TechnicienLayout></Protected>} />
      <Route path="/technicien/deblocages" element={<Protected roles={['technicien']}><TechnicienLayout><TechDeblocages /></TechnicienLayout></Protected>} />
      <Route path="/technicien/comptes-clients" element={<Protected roles={['technicien']}><TechnicienLayout><TechComptesClients /></TechnicienLayout></Protected>} />
      <Route path="/technicien/carte" element={<Protected roles={['technicien']}><TechnicienLayout><TechCarte /></TechnicienLayout></Protected>} />
      <Route path="/technicien/contrat" element={<Protected roles={['technicien']}><TechnicienLayout><TechContrat /></TechnicienLayout></Protected>} />
      <Route path="/technicien/profil" element={<Protected roles={['technicien']}><TechnicienLayout><TechProfil /></TechnicienLayout></Protected>} />

      <Route path="/admin" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminStats /></AdminLayout></Protected>} />
      <Route path="/admin/inscriptions" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminInscriptions /></AdminLayout></Protected>} />
      <Route path="/admin/techniciens" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminTechniciens /></AdminLayout></Protected>} />
      <Route path="/admin/interventions" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminInterventions /></AdminLayout></Protected>} />
      <Route path="/admin/deblocages" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminDeblocages /></AdminLayout></Protected>} />
      <Route path="/admin/factures" element={<Protected roles={['admin_principal']}><AdminLayout><AdminFactures /></AdminLayout></Protected>} />
      <Route path="/admin/signer-contrats" element={<Protected roles={['admin_principal']}><AdminLayout><AdminSignerContrats /></AdminLayout></Protected>} />
      <Route path="/admin/signalements" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminSignalements /></AdminLayout></Protected>} />
      <Route path="/admin/cartes" element={<Protected roles={['admin_principal']}><AdminLayout><AdminCartes /></AdminLayout></Protected>} />
      <Route path="/admin/paiements" element={<Protected roles={['admin_principal']}><AdminLayout><AdminPaiements /></AdminLayout></Protected>} />
      <Route path="/admin/contrats" element={<Protected roles={['admin_principal']}><AdminLayout><AdminContrats /></AdminLayout></Protected>} />
      <Route path="/admin/annuaire" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminAnnuaire /></AdminLayout></Protected>} />
      <Route path="/admin/journaux" element={<Protected roles={['admin_principal', 'admin_junior']}><AdminLayout><AdminJournaux /></AdminLayout></Protected>} />
      <Route path="/admin/parametres" element={<Protected roles={['admin_principal']}><AdminLayout><AdminParametres /></AdminLayout></Protected>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

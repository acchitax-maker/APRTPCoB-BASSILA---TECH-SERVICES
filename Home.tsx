import { Link } from 'react-router-dom';
import {
  Wrench, User, ShieldCheck, Search, FileText, Phone, MapPin, ArrowRight,
  Smartphone, ShieldAlert, Bell, CreditCard, Lock, Activity,
} from 'lucide-react';
import { Logo, ThemeToggle } from '@/components/ui';
import { CONTACTS, LOCALISATION } from '@/lib/constants';

const services = [
  { icon: Smartphone, titre: 'Réparation de téléphones', texte: 'Écrans, batteries, connecteurs de charge, micros, diagnostics complets par des techniciens vérifiés.' },
  { icon: ShieldCheck, titre: 'Comptes clients sécurisés', texte: 'Création et configuration de comptes Google, iCloud et autres, avec remise sécurisée au propriétaire.' },
  { icon: Search, titre: 'Suivi de réparation', texte: 'Chaque dépôt reçoit un numéro de suivi et un code confidentiel pour suivre votre téléphone partout.' },
  { icon: ShieldAlert, titre: 'Signalement perte / vol', texte: 'Base de données sécurisée des téléphones déclarés perdus ou volés, vérifiée par l\'administration.' },
  { icon: FileText, titre: 'Reçus professionnels', texte: 'Reçu PDF automatique avec QR code de vérification pour chaque intervention enregistrée.' },
  { icon: CreditCard, titre: 'Cartes professionnelles', texte: 'Cartes officielles des techniciens validés, avec identifiant unique et QR code de vérification.' },
];

export function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Barre de contact */}
      <div className="bg-emerald-700 px-4 py-1.5 text-center text-xs text-white sm:text-sm">
        <Phone className="mr-1 inline h-3.5 w-3.5" />{CONTACTS[0]} · {CONTACTS[1]}
        <span className="hidden sm:inline"> · <MapPin className="mr-1 inline h-3.5 w-3.5" />{LOCALISATION}</span>
      </div>

      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Logo />
            <div>
              <p className="text-sm font-bold leading-tight text-slate-800 dark:text-slate-100">APRTPCoB BASSILA</p>
              <p className="text-xs leading-tight text-emerald-600 dark:text-emerald-400">TECH SERVICES</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/connexion" className="btn-secondary px-3 py-1.5 text-sm">Connexion</Link>
            <Link to="/inscription-technicien" className="btn-primary hidden px-3 py-1.5 text-sm sm:inline-flex">Devenir technicien</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-800 via-emerald-700 to-emerald-900 px-4 py-16 text-white sm:py-24">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="mx-auto max-w-6xl animate-fade-in text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-white/20">
            <ShieldCheck className="h-3.5 w-3.5" /> Plateforme officielle des réparateurs de Bassila
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">
            APRTPCoB BASSILA - TECH SERVICES
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-emerald-100 sm:text-lg">
            La plateforme de référence pour l'organisation, le suivi et la sécurisation des activités
            des techniciens de réparation de téléphones mobiles à Bassila, au Bénin.
          </p>
          <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
            <Link to="/inscription-technicien" className="group flex items-center justify-between rounded-xl bg-white/10 p-4 text-left ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-white/20">
              <div className="flex items-center gap-3">
                <Wrench className="h-6 w-6" />
                <div><p className="font-semibold">Je suis technicien</p><p className="text-xs text-emerald-100">Créer mon compte</p></div>
              </div>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link to="/suivi" className="group flex items-center justify-between rounded-xl bg-white/10 p-4 text-left ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-white/20">
              <div className="flex items-center gap-3">
                <User className="h-6 w-6" />
                <div><p className="font-semibold">Je suis client</p><p className="text-xs text-emerald-100">Suivre ma réparation</p></div>
              </div>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link to="/connexion" className="group flex items-center justify-between rounded-xl bg-white/10 p-4 text-left ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-white/20">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6" />
                <div><p className="font-semibold">Administration</p><p className="text-xs text-emerald-100">Accès réservé</p></div>
              </div>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/signalement" className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-600">
              <ShieldAlert className="h-4 w-4" /> Signaler un téléphone perdu ou volé
            </Link>
            <Link to="/suivi" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50">
              <Search className="h-4 w-4" /> Suivre une réparation
            </Link>
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 sm:text-3xl">Nos services</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Tout ce dont les réparateurs et leurs clients ont besoin, en un seul endroit.</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s, i) => (
            <div key={s.titre} className="card p-5 transition-shadow hover:shadow-md" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                <s.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-semibold text-slate-800 dark:text-slate-100">{s.titre}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{s.texte}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Présentation */}
      <section className="bg-white py-16 dark:bg-slate-900">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:grid-cols-2">
          <div className="animate-fade-in">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 sm:text-3xl">À propos de l'APRTPCoB Bassila</h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              L'Association des Réparateurs de Téléphones Portables de Bassila (APRTPCoB) regroupe les
              techniciens professionnels de la ville de Bassila, dans le département du Donga au Bénin.
              Elle œuvre pour la professionnalisation du métier, la protection des clients et la
              confiance dans les échanges quotidiens.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Cette plateforme permet à chaque technicien membre de gérer ses interventions, générer des
              reçus professionnels, suivre ses recettes et disposer d'une carte professionnelle officielle.
              Les clients suivent leur réparation en temps réel grâce à un numéro de suivi unique.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { icon: Lock, label: 'Données chiffrées et accès contrôlé' },
                { icon: Activity, label: 'Journal des actions sensibles' },
                { icon: Bell, label: 'Notifications aux clients' },
              ].map((f) => (
                <div key={f.label} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <f.icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {f.label}
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3">
            <div className="card flex items-center gap-4 p-5">
              <Wrench className="h-8 w-8 text-emerald-600" />
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-100">Espace technicien complet</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">Interventions, reçus PDF, comptes clients, carte pro et contrat.</p>
              </div>
            </div>
            <div className="card flex items-center gap-4 p-5">
              <User className="h-8 w-8 text-emerald-600" />
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-100">Suivi client simple</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">Numéro de suivi + code confidentiel, depuis n'importe quel téléphone.</p>
              </div>
            </div>
            <div className="card flex items-center gap-4 p-5">
              <ShieldCheck className="h-8 w-8 text-emerald-600" />
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-100">Administration à deux niveaux</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">Validation des dossiers, signalements, cartes et journalisation complète.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <Logo size="sm" />
              <p className="font-bold text-slate-800 dark:text-slate-100">APRTPCoB BASSILA</p>
            </div>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Association des Réparateurs de Téléphones Portables de Bassila - Bénin.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100">Contacts</p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{CONTACTS[0]}<br />{CONTACTS[1]}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400"><MapPin className="mr-1 inline h-3.5 w-3.5" />{LOCALISATION}</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100">Liens</p>
            <div className="mt-2 flex flex-col gap-1 text-sm">
              <Link to="/cgu" className="text-slate-500 hover:text-emerald-600 dark:text-slate-400">Conditions générales d'utilisation</Link>
              <Link to="/confidentialite" className="text-slate-500 hover:text-emerald-600 dark:text-slate-400">Politique de confidentialité</Link>
              <Link to="/suivi" className="text-slate-500 hover:text-emerald-600 dark:text-slate-400">Suivre une réparation</Link>
              <Link to="/signalement" className="text-slate-500 hover:text-emerald-600 dark:text-slate-400">Signaler un téléphone</Link>
            </div>
          </div>
        </div>
        <p className="mt-8 text-center text-xs text-slate-400">© {new Date().getFullYear()} APRTPCoB Bassila - Tech Services. Tous droits réservés.</p>
      </footer>
    </div>
  );
}

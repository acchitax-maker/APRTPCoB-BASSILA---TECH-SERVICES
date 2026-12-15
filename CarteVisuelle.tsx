import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ShieldX, Smartphone } from 'lucide-react';
import { formatDate } from '@/lib/format';

interface CarteVisuelleProps {
  identifiantPro: string;
  statut: string;
  dateDelivrance: string;
  dateValidite: string | null;
  nom: string;
  prenoms: string;
  nomAtelier: string | null;
  photoUrl: string | null;
}

export function CarteVisuelle({ identifiantPro, statut, dateDelivrance, dateValidite, nom, prenoms, nomAtelier, photoUrl }: CarteVisuelleProps) {
  const [qr, setQr] = useState('');

  useEffect(() => {
    QRCode.toDataURL(`${window.location.origin}/verifier-carte?id=${encodeURIComponent(identifiantPro)}`, { margin: 1, width: 120 })
      .then(setQr)
      .catch(() => setQr(''));
  }, [identifiantPro]);

  const active = statut === 'active';
  const initiales = `${prenoms.charAt(0)}${nom.charAt(0)}`.toUpperCase();

  return (
    <div className={`overflow-hidden rounded-2xl shadow-lg ring-1 ring-slate-200 dark:ring-slate-700 ${active ? '' : 'grayscale'}`}>
      <div className="bg-gradient-to-r from-emerald-700 to-emerald-900 px-4 py-2.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold leading-tight">APRTPCoB BASSILA</p>
              <p className="text-[10px] leading-tight opacity-80">Réparateurs de téléphones - Bénin</p>
            </div>
          </div>
          <span className={`badge shrink-0 ${active ? 'bg-emerald-400/20 text-emerald-100' : 'bg-red-500/30 text-red-100'}`}>
            {active ? 'Active' : statut === 'revoquee' ? 'Révoquée' : 'Expirée'}
          </span>
        </div>
      </div>
      <div className="flex gap-3 bg-white p-4 dark:bg-slate-900">
        {photoUrl ? (
          <img src={photoUrl} alt="Photo du technicien" className="h-20 w-16 shrink-0 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700" />
        ) : (
          <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-lg font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            {initiales}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-slate-800 dark:text-slate-100">{prenoms} {nom}</p>
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">{nomAtelier || 'Atelier indépendant'}</p>
          <p className="mt-1 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">{identifiantPro}</p>
          <p className="text-[11px] text-slate-400">Délivrée le {formatDate(dateDelivrance)}</p>
          {dateValidite && <p className="text-[11px] text-slate-400">Valable jusqu'au {formatDate(dateValidite)}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          {qr ? <img src={qr} alt="QR code de vérification" className="h-16 w-16" /> : <div className="h-16 w-16 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />}
          <span className="text-[9px] text-slate-400">Vérification</span>
        </div>
      </div>
      {!active && (
        <div className="flex items-center justify-center gap-1.5 bg-red-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-white">
          <ShieldX className="h-4 w-4" /> Carte invalide
        </div>
      )}
    </div>
  );
}

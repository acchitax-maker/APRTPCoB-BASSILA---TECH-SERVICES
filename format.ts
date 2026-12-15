export function formatMoney(montant: number | string | null | undefined): string {
  const n = Number(montant ?? 0);
  return new Intl.NumberFormat('fr-FR').format(n) + ' FCFA';
}

export function formatDate(d: string | null | undefined): string {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return d;
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateTime(d: string | null | undefined): string {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return d;
  return date.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function generateCodeConfidentiel(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function generateReference(): string {
  return 'PAY-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
}

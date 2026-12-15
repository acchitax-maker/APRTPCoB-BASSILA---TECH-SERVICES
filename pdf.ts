import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { formatMoney, formatDate } from './format';
import { supabase } from './supabase';
import type { Intervention, Deblocage, CartePro, Contrat } from './types';

const CONTACT_1 = '01 97 15 10 40';
const CONTACT_2 = '01 97 52 08 96';
const LOGO_SRC = '/Screenshot_2026-12-15-00-19-06-39_7352322957d4404136654ef4adb64504.jpg';

async function logoDataUrl(): Promise<string | null> {
  try {
    const response = await fetch(LOGO_SRC);
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Logo indisponible'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, { margin: 1, width: 160 });
}

export async function fetchTechnicienInfos(technicianId: string): Promise<{ nom: string; prenoms: string; nom_atelier: string | null; arrondissement: string | null; identifiant_pro: string | null; telephone: string }> {
  const { data: prof } = await supabase.from('profiles').select('nom, prenoms, nom_atelier, arrondissement, telephone').eq('id', technicianId).maybeSingle();
  const p = (prof as { nom: string; prenoms: string; nom_atelier: string | null; arrondissement: string | null; telephone: string } | null) ?? { nom: '', prenoms: '', nom_atelier: null, arrondissement: null, telephone: '' };
  const { data: carte } = await supabase.from('cartes_pro').select('identifiant_pro').eq('technician_id', technicianId).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return { ...p, identifiant_pro: (carte as { identifiant_pro: string } | null)?.identifiant_pro ?? null };
}

async function signatureBlock(doc: jsPDF, y: number): Promise<void> {
  doc.setDrawColor(150);
  doc.rect(14, y, 70, 22, 'S');
  doc.rect(126, y, 70, 22, 'S');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text('Signature du technicien', 49, y + 26, { align: 'center' });
  doc.text('Signature du client', 161, y + 26, { align: 'center' });
}

async function header(doc: jsPDF, titre: string): Promise<number> {
  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, 210, 32, 'F');
  const logo = await logoDataUrl();
  if (logo) {
    doc.addImage(logo, 'JPEG', 4, 3, 26, 26);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.circle(17, 16, 9, 'F');
    doc.setTextColor(4, 120, 87);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('APC', 17, 18, { align: 'center' });
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('APRTPCoB BASSILA - TECH SERVICES', 36, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Association des Réparateurs de Téléphones Portables de Bassila', 40, 20);
  doc.text(`Tel : ${CONTACT_1} / ${CONTACT_2}  -  Bassila, Bénin`, 40, 25);
  doc.setTextColor(30, 30, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(titre, 105, 44, { align: 'center' });
  return 54;
}

function footer(doc: jsPDF) {
  const h = doc.internal.pageSize.getHeight();
  doc.setDrawColor(200);
  doc.line(14, h - 14, 196, h - 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text('APRTPCoB BASSILA - TECH SERVICES  -  Bassila, Bénin', 105, h - 8, { align: 'center' });
}

function kv(doc: jsPDF, x: number, y: number, label: string, value: string, w = 60) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text(label, x, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30);
  doc.text(doc.splitTextToSize(value || '-', w), x, y + 5);
}

function fieldRow(doc: jsPDF, y: number, pairs: Array<[string, string]>, x0 = 14, w = 60) {
  let x = x0;
  let i = 0;
  for (const [label, value] of pairs) {
    kv(doc, x, y, label, value, w);
    x += w + 8;
    i++;
  }
  return y + 20;
}

export async function generateReceiptPDF(i: Intervention, technicianId?: string): Promise<jsPDF> {
  const doc = new jsPDF();
  let y = await header(doc, `RECU DE DEPOT - ${i.tracking_number}`);
  const infos = technicianId ? await fetchTechnicienInfos(technicianId) : null;

  if (i.invoice_version > 1) {
    doc.setFillColor(254, 249, 231);
    doc.roundedRect(14, y - 2, 182, 8, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(180, 130, 0);
    doc.text(`FACTURE CORRIGEE - VERSION ${i.invoice_version}${i.correction_reason ? ` : ${i.correction_reason}` : ''}`, 105, y + 3.5, { align: 'center' });
    doc.setTextColor(30, 30, 30);
    y += 12;
  }

  doc.setDrawColor(220);
  doc.roundedRect(14, y, 182, 8, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`Recu no : ${i.tracking_number} (version ${i.invoice_version ?? 1})`, 18, y + 5.5);
  doc.text(`Date de depot : ${formatDate(i.date_depot)}`, 120, y + 5.5);
  y += 16;

  y = fieldRow(doc, y, [
    ['ATELIER', infos?.nom_atelier || 'Atelier agreé APRTPCoB'],
    ['TECHNICIEN', i.technicien_nom],
    ['CLIENT', i.client_nom],
  ]);
  y = fieldRow(doc, y, [
    ['ARRONDISSEMENT', infos?.arrondissement || '-'],
    ['ID PROFESSIONNEL', infos?.identifiant_pro || '-'],
    ['TEL CLIENT', i.client_telephone],
  ]);

  y += 2;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 42, 2, 2, 'F');
  kv(doc, 18, y + 6, 'TELEPHONE', `${i.marque} ${i.modele}`, 90);
  kv(doc, 110, y + 6, 'IMEI', i.imei || '-', 80);
  kv(doc, 18, y + 22, 'ETAT GENERAL', i.etat_general || '-', 90);
  kv(doc, 110, y + 22, 'ACCESSOIRES', i.accessoires || 'Aucun', 80);
  y += 50;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text('DESCRIPTION DE LA PANNE', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30);
  doc.text(doc.splitTextToSize(i.description_panne, 180), 14, y + 5);
  y += 18;
  if (i.diagnostic) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(110);
    doc.text('DIAGNOSTIC', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30);
    doc.text(doc.splitTextToSize(i.diagnostic, 180), 14, y + 5);
    y += 18;
  }

  y = Math.max(y, 175);
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(14, y, 182, 30, 2, 2, 'F');
  let x = 20;
  const montants: Array<[string, string]> = [
    ['MONTANT ESTIME', formatMoney(i.prix_estime)],
    ['AVANCE VERSEE', formatMoney(i.avance)],
    ['RESTE A PAYER', formatMoney(i.reste_a_payer)],
  ];
  for (const [label, value] of montants) {
    kv(doc, x, y + 8, label, value, 50);
    x += 60;
  }
  y += 40;

  const qr = await qrDataUrl(
    `${window.location.origin}/suivi?numero=${encodeURIComponent(i.tracking_number)}&code=${i.code_confidentiel}`
  );
  doc.addImage(qr, 'PNG', 14, y - 2, 24, 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(110);
  doc.text('Verification du recu', 26, y + 26, { align: 'center' });

  await signatureBlock(doc, y + 2);

  footer(doc);
  return doc;
}

export async function generateDeblocagePDF(d: Deblocage, technicianId?: string): Promise<jsPDF> {
  const doc = new jsPDF();
  let y = await header(doc, `RECU DE DEBLOCAGE - ${d.dossier_number}`);
  const infos = technicianId ? await fetchTechnicienInfos(technicianId) : null;

  doc.setDrawColor(220);
  doc.roundedRect(14, y, 182, 8, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`Dossier no : ${d.dossier_number}`, 18, y + 5.5);
  doc.text(`Date de depot : ${formatDate(d.date_depot)}`, 120, y + 5.5);
  y += 16;

  y = fieldRow(doc, y, [
    ['ATELIER', infos?.nom_atelier || 'Atelier agreé APRTPCoB'],
    ['TECHNICIEN', d.technicien_nom],
    ['CLIENT', d.client_nom],
  ]);
  y = fieldRow(doc, y, [
    ['ARRONDISSEMENT', infos?.arrondissement || '-'],
    ['ID PROFESSIONNEL', infos?.identifiant_pro || '-'],
    ['TEL CLIENT', d.client_telephone],
  ]);
  y += 2;

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 182, 30, 2, 2, 'F');
  kv(doc, 18, y + 6, 'TELEPHONE', `${d.marque} ${d.modele}`, 90);
  kv(doc, 110, y + 6, 'IMEI', d.imei || '-', 80);
  kv(doc, 18, y + 20, 'ETAT GENERAL', d.etat_general || '-', 90);
  y += 38;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text('DESCRIPTION DU PROBLEME', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30);
  doc.text(doc.splitTextToSize(d.description_probleme, 180), 14, y + 5);
  y += 8 + doc.splitTextToSize(d.description_probleme, 180).length * 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text('TYPE DE DEBLOCAGE', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30);
  doc.text(doc.splitTextToSize(d.description_demande || d.type_deblocage, 180), 14, y + 5);
  y += 16;

  y = Math.max(y, 190);
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(14, y, 182, 30, 2, 2, 'F');
  let x = 20;
  const montants: Array<[string, string]> = [
    ['COUT INTERVENTION', formatMoney(d.cout)],
    ['AVANCE RECUE', formatMoney(d.avance)],
    ['RESTE A PAYER', formatMoney(d.reste_a_payer)],
  ];
  for (const [label, value] of montants) {
    kv(doc, x, y + 8, label, value, 50);
    x += 60;
  }
  y += 40;

  const qr = await qrDataUrl(`${window.location.origin}/verifier-carte?id=${encodeURIComponent(d.dossier_number)}`);
  doc.addImage(qr, 'PNG', 14, y - 2, 24, 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(110);
  doc.text('Verification du recu', 26, y + 26, { align: 'center' });

  await signatureBlock(doc, y + 2);

  footer(doc);
  return doc;
}

export function downloadPDF(doc: jsPDF, filename: string) {
  doc.save(filename);
}

export async function generateCartePDF(
  carte: CartePro,
  tech: { nom: string; prenoms: string; nom_atelier: string | null; npi: string | null; photo_url: string | null }
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [86, 54] });
  // Fond
  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, 86, 54, 'F');
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 12, 86, 42, 'F');
  // Bandeau logo
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('APRTPCoB BASSILA', 3, 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.text('Association des Reparateurs de Telephones Portables de Bassila', 3, 9.5);

  // Photo
  if (tech.photo_url) {
    try {
      const res = await fetch(tech.photo_url);
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
      doc.addImage(dataUrl, 'JPEG', 3, 15, 20, 24);
    } catch {
      // photo indisponible : on continue sans photo
    }
  }
  if (!tech.photo_url) {
    doc.setFillColor(226, 232, 240);
    doc.rect(3, 15, 20, 24, 'F');
    doc.setTextColor(100);
    doc.setFontSize(5);
    doc.text('PHOTO', 13, 27.5, { align: 'center' });
  }

  // Infos
  doc.setTextColor(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`${tech.prenoms} ${tech.nom}`.trim(), 26, 19);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.text(tech.nom_atelier || 'Atelier independant', 26, 23.5);

  doc.setFontSize(6);
  doc.setTextColor(80);
  doc.text(`NPI : ${tech.npi || '-'}`, 26, 29);
  doc.text(`ID Pro : ${carte.identifiant_pro}`, 26, 32.5);
  doc.text(`Delivree le : ${formatDate(carte.date_delivrance)}`, 26, 36);
  if (carte.date_validite) {
    doc.text(`Valable jusqu'au : ${formatDate(carte.date_validite)}`, 26, 39.5);
  }

  // QR
  const qr = await qrDataUrl(`${window.location.origin}/verifier-carte?id=${carte.identifiant_pro}`);
  doc.addImage(qr, 'PNG', 66, 15, 17, 17);
  doc.setFontSize(4.5);
  doc.setTextColor(100);
  doc.text('Verification', 74.5, 34, { align: 'center' });

  // Cachet
  doc.setDrawColor(4, 120, 87);
  doc.setLineWidth(0.4);
  doc.rect(26, 43, 34, 8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(4, 120, 87);
  doc.text('CARTE PROFESSIONNELLE', 43, 47.5, { align: 'center' });
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.text(`APRTPCoB - ${carte.identifiant_pro}`, 43, 51, { align: 'center' });

  return doc;
}

export function cartePdfPath(technicianId: string, identifiantPro: string): string {
  return `${technicianId}/carte-${identifiantPro}.pdf`;
}

export async function generateContratSignePDF(
  c: Contrat,
  tech: { nom: string; prenoms: string; nom_atelier: string | null; npi: string | null }
): Promise<jsPDF> {
  const doc = new jsPDF();
  const y0 = await header(doc, `CONTRAT PROFESSIONNEL SIGNE - VERSION ${c.version}`);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const lines = doc.splitTextToSize(c.contenu, 182);
  doc.text(lines, 14, y0);
  let y = y0 + lines.length * 5 + 12;

  doc.setDrawColor(150);
  doc.line(14, y, 84, y);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(60);
  doc.text(`Signature du technicien : ${c.signature_nom || `${tech.prenoms} ${tech.nom}`}`, 14, y + 5);
  doc.text(`Accepte le : ${formatDate(c.accepte_le)}`, 14, y + 10);

  if (c.admin_signature && c.statut_signature === 'signe') {
    doc.addImage(c.admin_signature, 'PNG', 122, y - 14, 44, 17);
  }
  doc.setDrawColor(30, 64, 175);
  doc.setLineWidth(0.8);
  doc.line(116, y, 190, y);
  doc.setLineWidth(0.2);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(30, 64, 175);
  doc.text(`Signature officielle APRTPCoB : ${c.signed_by_name || 'Administrateur principal'}`, 116, y + 5);
  doc.setTextColor(110);
  doc.text(`Signe le : ${c.signed_at ? formatDate(c.signed_at) : '-'}`, 116, y + 10);
  doc.setTextColor(30, 30, 30);

  footer(doc);
  return doc;
}

export async function generateAnnuairePDF(
  rows: Array<{ nom: string; prenoms: string; nom_atelier: string | null; arrondissement: string | null; identifiant_pro: string | null; telephone: string; statut: string }>
): Promise<jsPDF> {
  const doc = new jsPDF();
  let y = await header(doc, 'LISTE GENERALE DES TECHNICIENS');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(110);
  doc.text(`Genere le ${new Date().toLocaleDateString('fr-FR')} - ${rows.length} technicien(s)`, 14, y);
  y += 8;

  const cols = [14, 15, 40, 78, 106, 132, 162];
  const drawHead = () => {
    doc.setFillColor(4, 120, 87);
    doc.rect(14, y, 182, 8, 'F');
    doc.setTextColor(255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('No', cols[0] + 2, y + 5.5);
    doc.text('Nom et prenoms', cols[1], y + 5.5);
    doc.text('Atelier', cols[2], y + 5.5);
    doc.text('Arrondissement', cols[3], y + 5.5);
    doc.text('No professionnel', cols[4], y + 5.5);
    doc.text('Telephone', cols[5], y + 5.5);
    doc.text('Statut', cols[6], y + 5.5);
    y += 8;
  };
  drawHead();

  let num = 0;
  let page = 1;
  for (const r of rows) {
    if (y > 258) {
      footer(doc);
      doc.addPage();
      page++;
      y = 20;
      drawHead();
    }
    num++;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(30);
    doc.text(String(num), cols[0] + 2, y + 4);
    doc.text(doc.splitTextToSize(`${r.prenoms} ${r.nom}`.trim(), cols[2] - cols[1] - 2)[0], cols[1], y + 4);
    doc.text(doc.splitTextToSize(r.nom_atelier || '-', cols[3] - cols[2] - 2)[0], cols[2], y + 4);
    doc.text(r.arrondissement || '-', cols[3], y + 4);
    doc.text(r.identifiant_pro || '-', cols[4], y + 4);
    doc.text(r.telephone || '-', cols[5], y + 4);
    doc.text(r.statut === 'valide' ? 'Actif' : r.statut, cols[6], y + 4);
    doc.setDrawColor(235);
    doc.line(14, y + 6, 196, y + 6);
    y += 7;
  }
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7);
  doc.setTextColor(110);
  doc.text(`Page ${page}`, 196, 265, { align: 'right' });
  footer(doc);
  return doc;
}

export async function generateContratPDF(c: Contrat, tech: { nom: string; prenoms: string; nom_atelier: string | null; npi: string | null }): Promise<jsPDF> {
  const doc = new jsPDF();
  const y = await header(doc, 'CONTRAT PROFESSIONNEL');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const lines = doc.splitTextToSize(c.contenu, 182);
  doc.text(lines, 14, y);
  let yc = y + lines.length * 5 + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`Accepte par : ${c.signature_nom || `${tech.prenoms} ${tech.nom}`}`, 14, yc);
  yc += 6;
  doc.text(`Le : ${formatDate(c.accepte_le)}`, 14, yc);
  yc += 12;
  doc.setDrawColor(150);
  doc.line(130, yc, 190, yc);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.text('Signature du technicien', 160, yc + 5, { align: 'center' });
  footer(doc);
  return doc;
}
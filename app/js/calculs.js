// Règles de calcul de MABOTIK : portage fidèle de l'application Android (domaine/Calculs, Finances, Operations, Quantites, Stock).
// Aucun accès à l'écran ni au réseau : ces fonctions sont testées contre les chiffres de l'application Android.
export const MILLE = 1000;
export const PASSAGE = 'Client(e) de passage';

export const CATEGORIES = {
  COMMERCE: ['Boutique', 'Boutique et commerce', 'Téléphones, pagnes, habits, alimentation…'],
  BEAUTE: ['Beauté', 'Beauté et coiffure', 'Coiffure, tresses, onglerie, maquillage'],
  EVENEMENTIEL: ['Événements', 'Événements et décoration', 'Décoration, location, fêtes'],
  RESTAURATION: ['Cuisine', 'Cuisine et restauration', 'Plats, traiteur, pâtisserie, jus'],
  ARTISANAT: ['Couture', 'Couture et fabrication', 'Couture, bijoux, savons, cuir'],
  SERVICES: ['Services', 'Services et prestations', 'Réparation, transport, cours, ménage'],
  AUTRE: ['Mon activité', 'Autre activité', 'Si aucune activité ne correspond'],
  // 0.75.1 : façons de travailler (« Comment travaillez-vous ? »)
  FABRICATION: ['Je fabrique', 'Fabrication sur commande', 'Soudure, menuiserie, cuir'],
  RENDEZ_VOUS: ['Sur rendez-vous', 'Travail sur rendez-vous', 'Cours, photo, henné, soins'],
  LOCATION: ['Je loue', 'Location de matériel', 'Chaises, bâches, sono, matériel'],
};
export const MOYENS = {
  ESPECES: 'Espèces', MYNITA: 'MyNITA', AMANA_TA: 'Amana Ta', AIRTEL_MONEY: 'Airtel Money', MOOV_FLOOZ: 'Moov Money',
  ZAMANI_CASH: 'Zamani', VIREMENT: 'Virement bancaire', AUTRE: 'Autre',
};
// [libellé, nature par défaut, achat de stock, personnel]
export const DEPENSES = {
  ACHAT_MARCHANDISES: ['Achat de marchandises', 'VARIABLE', true, false], MATIERES_PREMIERES: ['Matières premières, ingrédients', 'VARIABLE', true, false],
  TRANSPORT: ['Transport et livraison', 'VARIABLE', false, false], EMBALLAGE: ['Emballages', 'VARIABLE', false, false],
  PUBLICITE: ['Publicité', 'VARIABLE', false, false], LOYER: ['Loyer', 'FIXE', false, false], SALAIRES: ['Salaires et aides', 'FIXE', false, false],
  ELECTRICITE_EAU: ['Électricité et eau', 'FIXE', false, false], COMMUNICATION: ['Crédit téléphone et internet', 'FIXE', false, false],
  MATERIEL: ['Matériel et équipement', 'FIXE', false, false], TAXES: ['Taxes et frais', 'FIXE', false, false], AUTRE: ['Autre dépense', 'VARIABLE', false, false],
  DEPENSE_PERSONNELLE: ['Dépense personnelle', 'VARIABLE', false, true], RETRAIT_PERSONNEL: ["Retrait personnel de l'entrepreneur", 'VARIABLE', false, true],
};
export const TYPES = { VENTE_DIRECTE: 'Vente directe', COMMANDE: 'Commande', RESERVATION: 'Réservation', RENDEZ_VOUS: 'Rendez-vous', DEVIS: 'Devis' };
export const ETAPES = {
  CONFIRMEE: 'Confirmée', EN_PREPARATION: 'En préparation', PRETE: 'Prête', EN_LIVRAISON: 'En livraison', LIVREE: 'Livrée', RESERVEE: 'Réservée',
  EN_COURS: 'En cours', REALISEE: 'Réalisée', PREVU: 'Prévu', HONORE: 'Honoré', ABSENTE: 'Absente', ENVOYE: 'Envoyé', REFUSE: 'Refusé', EXPIRE: 'Expiré', ANNULEE: 'Annulée',
};
export const REALISEES = new Set(['LIVREE', 'REALISEE', 'HONORE']);
export const ABANDONS = new Set(['ABSENTE', 'REFUSE', 'EXPIRE', 'ANNULEE']);
export const FINANCEMENTS = {
  APPORT: 'Mon argent mis dans la caisse', PRET: 'Prêt reçu', INVESTISSEMENT: 'Investissement reçu', SUBVENTION: 'Subvention reçue', AUTRE_ENTREE: 'Autre entrée',
  REMBOURSEMENT_PRET: 'Remboursement de prêt', RETRAIT_PERSO: 'Je me paie',
};
export const UNITES = { '': 'À la pièce', m: 'Au mètre', kg: 'Au kilo', l: 'Au litre', yard: 'Au yard' };
// code : [pays, indicatif, chiffres du numéro local, symbole, préfixe national]
export const PAYS = {
  NE: ['Niger', '227', 8, 'F'], BJ: ['Bénin', '229', 10, 'F'], BF: ['Burkina Faso', '226', 8, 'F'], CI: ["Côte d'Ivoire", '225', 10, 'F'],
  ML: ['Mali', '223', 8, 'F'], SN: ['Sénégal', '221', 9, 'F'], TG: ['Togo', '228', 8, 'F'], CM: ['Cameroun', '237', 9, 'F'], TD: ['Tchad', '235', 8, 'F'],
  GN: ['Guinée', '224', 9, 'FG'], NG: ['Nigeria', '234', 10, '₦', '0'], GH: ['Ghana', '233', 9, 'GH₵', '0'], MA: ['Maroc', '212', 9, 'DH', '0'],
};
let pays = 'NE';
export const choisirPays = (c) => { pays = PAYS[c] ? c : 'NE'; };
export const symbole = () => PAYS[pays][3];

// ---------- Montants, quantités, textes ----------
const INSEC = '\u00a0';
const milliers = (n) => String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, INSEC);
export const nombre = (n) => (n < 0 ? '−' + INSEC : '') + milliers(n);
export const fcfa = (n) => nombre(n) + INSEC + symbole();
export const simple = (t) => String(t ?? '').trim().toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '');
/** Demi-franc arrondi vers le haut, comme l'application. */
export function montantLigne(mil, prix) {
  const brut = mil * prix;
  return brut >= 0 ? Math.floor((brut + 500) / 1000) : -Math.floor((-brut + 500) / 1000);
}
export const milliemes = (l) => l.quantiteMillieme ?? l.quantite * MILLE;
const mil = milliemes;
export const montant = (l) => montantLigne(mil(l), l.prixUnitaire);
export const estDecimale = (u) => !!u && u in UNITES;
export const quantiteEntiere = (q) => (q === 0 ? 0 : Math.sign(q) * Math.max(1, Math.floor((Math.abs(q) + 500) / 1000)));
export const milliemesSiDecimal = (q) => (q % MILLE === 0 ? null : q);
export function quantite(q, unite = '') {
  const abs = Math.abs(q), reste = abs % MILLE;
  const t = (q < 0 ? '-' : '') + Math.floor(abs / MILLE) + (reste ? ',' + String(reste).padStart(3, '0').replace(/0+$/, '') : '');
  return estDecimale(unite) ? t + ' ' + unite : t;
}
export function lireQuantite(texte) {
  const m = /^(\d{0,5})(?:[.,](\d{0,3}))?$/.exec(String(texte).trim());
  if (!m || (!m[1] && !m[2])) return null;
  return Number(m[1] || 0) * MILLE + Number((m[2] || '').padEnd(3, '0'));
}
/** Un montant tapé (« 12 500 ») ; null si ce n'est pas un nombre entier positif. */
export function lireMontant(t) {
  const s = String(t ?? '').replace(/[\s\u00a0\u202f]/g, '');
  return /^\d{1,12}$/.test(s) ? Number(s) : null;
}

// ---------- Dates (jour de l'appareil) ----------
export const debutJour = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const jourEpoch = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
export const deJourEpoch = (n) => { const u = new Date(n * 86400000); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); };
const plus = (d, j) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + j);
const lundiDe = (j) => plus(j, -((j.getDay() + 6) % 7));
const de = (a, b) => ({ debut: a && jourEpoch(a), fin: jourEpoch(b) });
/** Période → { debut, fin } en jours (bornes comprises) ; debut null = depuis toujours. */
export function intervalle(p, auj = new Date()) {
  const j = debutJour(auj), a = j.getFullYear(), m = j.getMonth();
  if (p === 'JOUR') return de(j, j);
  if (p === 'SEMAINE') return de(lundiDe(j), j);
  if (p === 'MOIS') return de(new Date(a, m, 1), j);
  if (p === 'MOIS_DERNIER') return de(new Date(a, m - 1, 1), new Date(a, m, 0));
  if (p === 'ANNEE') return de(new Date(a, 0, 1), j);
  return de(null, j);
}
/** Période précédente complète, pour comparer. */
export function precedente(p, auj = new Date()) {
  const j = debutJour(auj), l = lundiDe(j);
  if (p === 'JOUR') return de(plus(j, -1), plus(j, -1));
  if (p === 'SEMAINE') return de(plus(l, -7), plus(l, -1));
  if (p === 'MOIS') return intervalle('MOIS_DERNIER', auj);
  if (p === 'ANNEE') return de(new Date(j.getFullYear() - 1, 0, 1), new Date(j.getFullYear() - 1, 11, 31));
  return null;
}
export const contient = (i, ms) => { const j = jourEpoch(new Date(ms)); return (i.debut === null || j >= i.debut) && j <= i.fin; };

// ---------- Une opération complète (commande + client + lignes + paiements) ----------
export const somme = (l, f) => l.reduce((t, x) => t + f(x), 0);
export function operations(d) {
  const clients = new Map(d.clientes.map((c) => [c.id, c]));
  const m = new Map(d.commandes.map((c) => [c.id, { ...c, cliente: clients.get(c.clienteId) ?? { id: c.clienteId, nom: '?', telephone: '' }, lignes: [], paiements: [] }]));
  for (const l of d.lignes) m.get(l.commandeId)?.lignes.push(l);
  for (const p of d.paiements) m.get(p.commandeId)?.paiements.push(p);
  for (const o of m.values()) {
    o.total = somme(o.lignes, montant) + o.fraisLivraison;
    o.paye = somme(o.paiements, (p) => p.montant);
    o.reste = Math.max(0, o.total - o.paye);
    o.estDevis = o.type === 'DEVIS';
    o.horsTotaux = o.statut === 'ANNULEE' || o.estDevis || ABANDONS.has(o.etape);
    o.realisee = !o.horsTotaux && o.realiseeLe != null;
    o.creance = o.realisee ? o.reste : 0;
    o.aPercevoir = !o.horsTotaux && !o.realisee ? o.reste : 0;
    o.avance = !o.horsTotaux && !o.realisee ? o.paye : 0;
    o.aRendre = o.horsTotaux && !o.estDevis ? Math.max(0, o.paye - (o.acompteConserve || 0)) : 0;
    o.enCours = !o.horsTotaux && !REALISEES.has(o.etape);
  }
  return [...m.values()];
}
export const etapesDe = (type, cat) => ({
  VENTE_DIRECTE: ['REALISEE'], RESERVATION: ['RESERVEE', 'EN_COURS', 'REALISEE'], RENDEZ_VOUS: ['PREVU', 'EN_COURS', 'HONORE'], DEVIS: ['ENVOYE'],
  COMMANDE: ['ARTISANAT', 'FABRICATION'].includes(cat) ? ['CONFIRMEE', 'EN_PREPARATION', 'PRETE', 'LIVREE']
    : ['SERVICES', 'AUTRE', 'BEAUTE', 'EVENEMENTIEL', 'RENDEZ_VOUS', 'LOCATION'].includes(cat) ? ['CONFIRMEE', 'EN_COURS', 'REALISEE']
      : ['CONFIRMEE', 'EN_PREPARATION', 'PRETE', 'EN_LIVRAISON', 'LIVREE'],
})[type];
/** Types proposés par métier (hors vente directe, qui se fait dans « Vendre »). */
export const typesDe = (cat) => ({
  BEAUTE: ['RENDEZ_VOUS'], EVENEMENTIEL: ['RESERVATION', 'DEVIS'], ARTISANAT: ['COMMANDE', 'DEVIS'],
  SERVICES: ['RENDEZ_VOUS', 'COMMANDE', 'DEVIS'], AUTRE: ['COMMANDE', 'RENDEZ_VOUS', 'DEVIS'],
  FABRICATION: ['COMMANDE', 'DEVIS'], RENDEZ_VOUS: ['RENDEZ_VOUS'], LOCATION: ['RESERVATION', 'DEVIS'],
})[cat] ?? ['COMMANDE'];
export const statutDe = (e) => (['PRETE', 'EN_LIVRAISON', 'EN_COURS'].includes(e) ? 'EN_LIVRAISON' : REALISEES.has(e) ? 'LIVREE' : ABANDONS.has(e) ? 'ANNULEE' : 'A_PREPARER');
export const libelleType = (t, cat) => (t === 'COMMANDE' && cat === 'SERVICES' ? 'Prestation' : TYPES[t] ?? t);
export function libelleEtape(e, type, cat) {
  if (type === 'VENTE_DIRECTE' && e === 'REALISEE') return 'Vendue';
  const fab = cat === 'ARTISANAT' || cat === 'FABRICATION';
  if (e === 'EN_PREPARATION') return fab ? 'En fabrication' : cat === 'RESTAURATION' ? 'En cuisine' : 'En préparation';
  if (fab && e === 'PRETE') return 'Prête à récupérer';
  if (fab && e === 'LIVREE') return 'Récupérée';
  if (e === 'EN_COURS' && type === 'RESERVATION') return 'En préparation';
  return e === 'ENVOYE' ? 'Devis envoyé' : ETAPES[e] ?? e;
}

// ---------- Bilan (chiffre d'affaires, encaissé, marge, bénéfice, caisse) ----------
export function bilan(d, ops, i, activite = null, principale = null) {
  const actDe = (x) => x.activiteId ?? principale;
  const deLAct = (l) => (activite == null ? l : l.filter((x) => actDe(x) === activite));
  const dans = (ms) => contient(i, ms);
  const cle = (act, nom) => act + '|' + nom.trim().toLowerCase();
  const nonDevis = deLAct(ops.filter((o) => !o.estDevis));
  const actives = nonDevis.filter((o) => !o.horsTotaux);
  const vendues = actives.filter((o) => o.realisee && dans(o.realiseeLe));
  const paiements = nonDevis.flatMap((o) => o.paiements).filter((p) => dans(p.date));
  const parId = new Map(), parNom = new Map();
  for (const a of [...d.articles].sort((x, y) => x.modifieLe - y.modifieLe)) if (a.cout != null) { parId.set(a.id, a.cout); parNom.set(cle(a.activiteId, a.nom), a.cout); }
  const noms = new Map(d.articles.map((a) => [a.id, a.nom]));
  let cout = 0, valeur = 0, couverte = 0, sansCout = 0;
  const manque = new Set(), produits = new Map();
  for (const o of vendues) for (const l of o.lignes) {
    const v = montant(l); valeur += v;
    const c = l.coutUnitaire ?? (l.articleId != null ? parId.get(l.articleId) : undefined) ?? parNom.get(cle(actDe(o), l.produit)) ?? null;
    const nom = l.articleId != null ? noms.get(l.articleId) : undefined;
    const k = nom ? '#' + l.articleId : l.produit.trim().toLowerCase();
    const p = produits.get(k) ?? { nom: (nom ?? l.produit).trim(), mil: 0, ventes: 0, cout: 0, inconnu: false, unite: '' };
    produits.set(k, p);
    p.mil += mil(l); p.ventes += v; if (l.unite) p.unite = l.unite;
    if (c == null) { sansCout++; manque.add(l.produit.trim()); p.inconnu = true; } else { const x = montantLigne(mil(l), c); cout += x; couverte += v; p.cout += x; }
  }
  const dep = deLAct(d.depenses.filter((x) => !x.perso && dans(x.date)));
  const fin = deLAct((d.financements ?? []).filter((f) => dans(f.date)));
  const typeFin = (t) => somme(fin.filter((f) => f.type === t), (f) => f.montant);
  const charges = somme(dep.filter((x) => !DEPENSES[x.categorie]?.[2] && !DEPENSES[x.categorie]?.[3]), (x) => x.montant);
  // Pertes de stock notées sur la période, au coût d'achat
  const arts = new Map(d.articles.map((a) => [a.id, a]));
  let pertes = 0;
  for (const m of d.mouvementsStock ?? []) {
    const a = arts.get(m.articleId);
    if (m.type !== 'PERTE' || !a || !dans(m.date) || (activite != null && a.activiteId !== activite)) continue;
    const c = m.coutUnitaire; if (c != null) pertes += montantLigne(-mil(m), c);
  }
  const ventes = somme(vendues, (o) => o.total), encaisse = somme(paiements, (p) => p.montant), depenses = somme(dep, (x) => x.montant);
  const financements = ['APPORT', 'PRET', 'INVESTISSEMENT', 'SUBVENTION', 'AUTRE_ENTREE'].reduce((t, k) => t + typeFin(k), 0);
  const conserves = somme(nonDevis.filter((o) => o.horsTotaux && o.conserveLe != null && dans(o.conserveLe)), (o) => o.acompteConserve || 0);
  const couverture = valeur === 0 ? null : Math.floor((couverte * 100) / valeur);
  const etat = sansCout === 0 ? 'CALCULE' : (couverture ?? 0) >= 70 && couverte > 0 ? 'ESTIME' : 'INCOMPLET';
  const coutVentes = etat === 'CALCULE' ? cout : etat === 'ESTIME' ? cout + Math.trunc(((valeur - couverte) * cout) / couverte) : null;
  const marge = coutVentes == null ? null : ventes - coutVentes;
  const parMoyen = {}; for (const p of paiements) parMoyen[p.moyen] = (parMoyen[p.moyen] ?? 0) + p.montant;
  const parCategorie = {}; for (const x of dep) parCategorie[x.categorie] = (parCategorie[x.categorie] ?? 0) + x.montant;
  return {
    nbVentes: vendues.length, ventes, encaisse, parMoyen, depenses, parCategorie, charges, coutVentes, marge, pertes, conserves, etat, couverture, manque: [...manque],
    benefice: marge == null ? null : marge - charges + conserves - pertes,
    creances: somme(actives, (o) => o.creance), aPercevoir: somme(actives, (o) => o.aPercevoir), avances: somme(actives, (o) => o.avance),
    financements, remboursementsPret: typeFin('REMBOURSEMENT_PRET'), retraits: typeFin('RETRAIT_PERSO'),
    caisse: encaisse + financements - depenses - typeFin('REMBOURSEMENT_PRET') - typeFin('RETRAIT_PERSO'),
    produits: [...produits.values()].map((p) => ({ ...p, cout: p.inconnu ? null : p.cout })).sort((a, b) => b.ventes - a.ventes),
  };
}

// ---------- Stock : calculé à partir des mouvements, des ventes et des achats reçus ----------
export function stock(a, d, ops, principale) {
  const siens = (d.mouvementsStock ?? []).filter((m) => m.articleId === a.id);
  const vendu = (o) => somme(o.lignes.filter((l) => (l.articleId != null ? l.articleId === a.id
    : (o.activiteId ?? principale) === a.activiteId && l.produit.trim().toLowerCase() === a.nom.trim().toLowerCase())), mil);
  const reserve = somme(ops.filter((o) => !o.horsTotaux && !o.realisee), vendu);
  if (!siens.length) return { compte: false, mil: 0, reserve, bas: false, rupture: false };
  const depuis = Math.min(...siens.map((m) => m.date));
  const f = d.fournisseurs ?? {}, recus = new Set((f.achats ?? []).filter((x) => x.recu && x.date >= depuis).map((x) => x.id));
  const achete = somme((f.lignes ?? []).filter((l) => recus.has(l.achatId) && l.articleId === a.id), mil);
  const q = somme(siens, mil) + achete - somme(ops.filter((o) => o.realisee && o.realiseeLe >= depuis), vendu);
  return { compte: true, mil: q, reserve, rupture: q <= 0, bas: q <= 0 || (a.seuilAlerte != null && q <= a.seuilAlerte * MILLE) };
}

// ---------- WhatsApp : message préparé, jamais envoyé tout seul ----------
export function numeroWhatsApp(tel) {
  const [, ind, n, , pre] = PAYS[pays];
  const t = String(tel ?? '').trim(); let c = t.replace(/\D/g, '');
  if (t.startsWith('00')) c = c.slice(2);
  if (c.length === n) return ind + c;
  if (pre && c.length === n + 1 && c.startsWith(pre)) return ind + c.slice(1);
  return c.length >= 10 && c.length <= 15 ? c : null;
}
export const lienWhatsApp = (tel, message) => `https://wa.me/${numeroWhatsApp(tel) ?? ''}?text=${encodeURIComponent(message)}`;
export const dateCourte = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const signature = (p) => p?.entreprise?.trim() || p?.nom?.trim() || '';
function phrasePaiement(r) {
  const n = [r.numero_mynita && `MyNITA ${r.numero_mynita}`, r.numero_amanata && `Amana Ta ${r.numero_amanata}`].filter(Boolean);
  return n.length ? [`Pour payer : ${n.join(' ou ')}`] : [];
}
export function messageRecu(o, profil, reglages = {}) {
  const l = [o.cliente.nom === PASSAGE ? 'Bonjour,' : `Bonjour ${o.cliente.nom},`,
    o.estDevis ? `Voici votre devis du ${dateCourte(o.dateCommande)} :` : `Voici le récapitulatif n° ${o.id} du ${dateCourte(o.dateCommande)} :`];
  for (const x of o.lignes) l.push(`- ${quantite(mil(x), x.unite)} × ${x.produit} : ${fcfa(montant(x))}`);
  if (o.fraisLivraison > 0) l.push(`Livraison : ${fcfa(o.fraisLivraison)}`);
  l.push(`Total : ${fcfa(o.total)}`);
  if (!o.estDevis) {
    if (o.paye > 0) l.push(`Déjà payé : ${fcfa(o.paye)}`);
    if (o.reste > 0) l.push(`Reste à payer : ${fcfa(o.reste)}`, ...phrasePaiement(reglages)); else l.push('Tout est payé, merci !');
  }
  return [...l, 'Merci pour votre confiance.', signature(profil)].join('\n');
}
export const messageRelance = (o, profil, reglages = {}) => [`Bonjour ${o.cliente.nom},`,
  `Petit rappel : il reste ${fcfa(o.reste)} à régler pour votre achat n° ${o.id} du ${dateCourte(o.dateCommande)} (total ${fcfa(o.total)}, déjà payé ${fcfa(o.paye)}).`,
  ...phrasePaiement(reglages), "Merci d'avance !", signature(profil)].join('\n');

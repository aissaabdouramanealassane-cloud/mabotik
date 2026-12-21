// Ce que l'on peut faire dans MABOTIK web : mêmes contrôles et mêmes champs enregistrés que l'application Android (data/Depot).
// Chaque action reçoit les données [d], les modifie et renvoie l'élément ; en cas d'erreur, rien n'est modifié.
import * as C from './calculs.js';

export class Refus extends Error {}
const exiger = (c, m) => { if (!c) throw new Refus(m); };
const suivant = (l) => l.reduce((m, x) => Math.max(m, x.id), 0) + 1;
const ajouter = (l, x) => { const y = { id: suivant(l), ...x }; l.push(y); return y; };
const trouver = (l, id, quoi) => { const x = l.find((y) => y.id === id); exiger(x, `${quoi} n'existe plus. Revenez à la liste.`); return x; };
const txt = (t, max = 200) => String(t ?? '').trim().slice(0, max);
const op = (d, id) => { const o = C.operations(d).find((x) => x.id === id); exiger(o, "Cette opération n'existe plus. Revenez à la liste."); return o; };
export const activitePrincipale = (d) => d.activites.find((a) => a.principale && !a.archivee) ?? d.activites.find((a) => !a.archivee);
const categorieDe = (d, id) => (d.activites.find((a) => a.id === id) ?? activitePrincipale(d))?.categorie;
const pasFutur = (date, t) => exiger(date <= t + 60000, 'La date ne peut pas être dans le futur.');
function journal(d, objet, objetId, action, resume, t, avant = '', apres = '') { ajouter(d.fournisseurs.journal, { date: t, objet, objetId, action, resume, avant, apres }); }

/** Deux fois le même montant en moins d'une minute : on demande confirmation avant de compter deux fois. */
const doublon = (l, montant, t) => l.some(([m, quand]) => m === montant && Math.abs(t - quand) < 60000);
export class Doublon extends Refus {}

// ---------- Inscription, profil ----------
export function creerEspace(d, { nom, telephone = '', entreprise = '', categorie, pays = 'NE' }, t = Date.now()) {
  exiger(txt(nom), 'Écrivez votre nom.'); exiger(C.CATEGORIES[categorie], 'Choisissez votre métier.');
  d.profil = { nom: txt(nom, 80), telephone: txt(telephone, 30), entreprise: txt(entreprise, 80), ville: '', description: '', creeLe: t, modifieLe: t, nif: '', rccm: '', cnss: '', autreIdentifiant: '' };
  if (!d.activites.length) ajouter(d.activites, { categorie, nom: C.CATEGORIES[categorie][0], principale: true, archivee: false, creeLe: t, nomCommercial: '' });
  d.reglages.pays = C.PAYS[pays] ? pays : 'NE';
}
export function modifierProfil(d, s, t = Date.now()) {
  exiger(txt(s.nom), 'Écrivez votre nom.');
  Object.assign(d.profil, { nom: txt(s.nom, 80), telephone: txt(s.telephone, 30), entreprise: txt(s.entreprise, 80), ville: txt(s.ville, 60), modifieLe: t });
  if (C.PAYS[s.pays]) d.reglages.pays = s.pays;
  d.reglages.numero_mynita = txt(s.mynita, 30); d.reglages.numero_amanata = txt(s.amanata, 30);
}

// ---------- Clients ----------
export function client(d, { id, nom, telephone = '', adresse = '' }, t = Date.now()) {
  exiger(txt(nom), 'Écrivez le nom du client(e).');
  const s = { nom: txt(nom, 80), telephone: txt(telephone, 30), adresse: txt(adresse) };
  return id ? Object.assign(trouver(d.clientes, id, 'Ce client(e)'), s) : ajouter(d.clientes, { ...s, creeLe: t });
}
export function supprimerClient(d, id) {
  exiger(!d.commandes.some((c) => c.clienteId === id), "Ce client(e) a des opérations dans l'historique : sa fiche est gardée pour que vos chiffres restent justes.");
  d.clientes = d.clientes.filter((c) => c.id !== id); d.champsClients = d.champsClients.filter((c) => c.clienteId !== id);
}
function trouverOuCreerClient(d, { clienteId, nouveau, telephone }, t) {
  if (clienteId) return trouver(d.clientes, clienteId, 'Ce client(e)').id;
  const nom = txt(nouveau, 80) || C.PASSAGE;
  const existant = d.clientes.find((c) => C.simple(c.nom) === C.simple(nom) && (nom === C.PASSAGE || !telephone || !c.telephone || c.telephone === telephone));
  return existant?.id ?? client(d, { nom, telephone }, t).id;
}

// ---------- Produits et stock ----------
export function produit(d, s, t = Date.now()) {
  exiger(txt(s.nom), 'Écrivez le nom.'); exiger(s.prix > 0, 'Mettez le prix de vente.'); exiger(s.cout == null || s.cout >= 0, 'Le coût ne peut pas être négatif.');
  const activiteId = s.activiteId ?? activitePrincipale(d).id;
  exiger(!d.articles.some((a) => a.id !== s.id && !a.archive && a.activiteId === activiteId && C.simple(a.nom) === C.simple(s.nom)), `« ${txt(s.nom)} » existe déjà.`);
  const v = { nom: txt(s.nom, 80), type: s.type === 'PRESTATION' ? 'PRESTATION' : 'PRODUIT', prix: s.prix, cout: s.cout ?? null, unite: s.unite ?? '', categorieProduit: txt(s.categorieProduit, 40), modifieLe: t };
  let a;
  if (s.id) { a = trouver(d.articles, s.id, 'Ce produit'); Object.assign(a, v); } else a = ajouter(d.articles, { activiteId, ...v, archive: false, creeLe: t, suiviStock: false, seuilAlerte: null, photo: null, codeBarre: null });
  if (s.seuilAlerte !== undefined) a.seuilAlerte = s.seuilAlerte;
  if (s.stockDepart != null && a.type === 'PRODUIT' && !d.mouvementsStock.some((m) => m.articleId === a.id)) { a.suiviStock = true; mouvement(d, { articleId: a.id, type: 'DEPART', mil: s.stockDepart }, t); }
  return a;
}
export function archiver(d, id, archive = true, t = Date.now()) { Object.assign(trouver(d.articles, id, 'Ce produit'), { archive, modifieLe: t }); }
export function mouvement(d, { articleId, type, mil, motif = '', cout = null }, t = Date.now()) {
  const a = trouver(d.articles, articleId, 'Ce produit'), siens = d.mouvementsStock.filter((m) => m.articleId === articleId);
  exiger(a.suiviStock, "Activez d'abord le suivi du stock de cet article."); exiger(mil != null && mil >= 0, 'Écrivez la quantité.');
  exiger(C.estDecimale(a.unite) || mil % C.MILLE === 0, 'Cet article se compte à la pièce : quantité entière.');
  if (type === 'DEPART') exiger(!siens.length, 'Le stock de départ est déjà noté.'); else exiger(siens.length, "Notez d'abord le stock de départ.");
  let q = mil;
  if (type === 'ENTREE' || type === 'PERTE') { exiger(mil > 0, 'Écrivez la quantité.'); if (type === 'PERTE') q = -mil; }
  if (type === 'AJUSTEMENT') { q = mil - C.stock(a, d, C.operations(d), activitePrincipale(d)?.id).mil; exiger(q !== 0, 'Le stock est déjà juste : rien à corriger.'); }
  if (type === 'ENTREE' && cout != null && a.cout == null) Object.assign(a, { cout, modifieLe: t });
  return ajouter(d.mouvementsStock, { articleId, type, quantite: C.quantiteEntiere(q), date: t, coutUnitaire: (type === 'ENTREE' ? cout : null) ?? a.cout, motif: txt(motif), creeLe: t, quantiteMillieme: C.milliemesSiDecimal(q) });
}

// ---------- Ventes et commandes ----------
function ecrireLignes(d, commandeId, lignes, activiteId) {
  for (const l of lignes) {
    const a = l.articleId ? d.articles.find((x) => x.id === l.articleId) : d.articles.find((x) => !x.archive && x.activiteId === activiteId && C.simple(x.nom) === C.simple(l.produit));
    ajouter(d.lignes, { commandeId, produit: txt(l.produit, 120), quantite: C.quantiteEntiere(l.mil), prixUnitaire: l.prix, coutUnitaire: a?.cout ?? null, articleId: a?.id ?? null, quantiteMillieme: C.milliemesSiDecimal(l.mil), unite: l.unite ?? '' });
  }
}
/**
 * Note une vente directe ou une commande, réservation, rendez-vous, devis. [lignes] : { produit, mil, prix, unite, articleId }.
 * [avance] = argent déjà reçu : pour une vente « Pas encore payé », 0.
 */
export function noter(d, s, t = Date.now()) {
  exiger(s.lignes?.length, 'Ajoutez au moins un produit.');
  for (const l of s.lignes) {
    exiger(txt(l.produit), 'Écrivez le nom du produit.'); exiger(l.mil > 0 && l.mil <= 99999000, `« ${l.produit} » : vérifiez la quantité.`);
    exiger(C.estDecimale(l.unite) || l.mil % C.MILLE === 0, `« ${l.produit} » se compte à la pièce.`); exiger(l.prix > 0, `Mettez le prix de « ${l.produit} ».`);
  }
  const frais = s.frais ?? 0, avance = s.avance ?? 0, total = C.somme(s.lignes, (l) => C.montantLigne(l.mil, l.prix)) + frais;
  exiger(frais >= 0, 'Les frais ne peuvent pas être négatifs.'); exiger(avance >= 0 && avance <= total, `L'avance dépasse le total (${C.fcfa(total)}).`);
  exiger(s.type !== 'DEVIS' || avance === 0, "Un devis n'est pas une vente : aucun paiement ne peut y être noté.");
  exiger(s.type === 'VENTE_DIRECTE' ? avance === total || s.clienteId || txt(s.nouveau) : s.clienteId || txt(s.nouveau), 'Qui est le client(e) ? Écrivez son nom pour vous en souvenir.');
  const activiteId = s.activiteId ?? activitePrincipale(d).id, cat = categorieDe(d, activiteId), etape = C.etapesDe(s.type, cat)[0], realisee = C.REALISEES.has(etape);
  const clienteId = trouverOuCreerClient(d, s, t);
  const c = ajouter(d.commandes, {
    clienteId, dateCommande: t, dateLivraison: s.jour ?? null, statut: C.statutDe(etape), canal: s.canal ?? 'SUR_PLACE', fraisLivraison: frais, note: txt(s.note, 500), modifieLe: t, activiteId,
    heure: s.heure ?? null, type: s.type, etape, realiseeLe: realisee ? t : null, numeroDevis: null, adresseLivraison: txt(s.adresse), livreur: '', paiementALaLivraison: false,
    acompteConserve: 0, conserveLe: null, photoModele: null,
  });
  if (s.type === 'DEVIS') c.numeroDevis = 'D-' + String(c.id).padStart(4, '0');
  ecrireLignes(d, c.id, s.lignes, activiteId);
  if (avance > 0) ajouter(d.paiements, { commandeId: c.id, montant: avance, moyen: s.moyen ?? 'ESPECES', date: t, nature: realisee ? 'PAIEMENT' : 'ACOMPTE' });
  return c;
}
/** Corrige une commande : le nouveau total ne peut jamais être plus petit que l'argent déjà reçu. */
export function corriger(d, id, s, t = Date.now()) {
  const o = op(d, id), frais = s.frais ?? 0;
  exiger(s.lignes?.length && s.lignes.every((l) => txt(l.produit) && l.mil > 0 && l.prix > 0), 'Vérifiez les produits, les quantités et les prix.');
  const total = C.somme(s.lignes, (l) => C.montantLigne(l.mil, l.prix)) + frais;
  exiger(total >= o.paye, `Le nouveau total (${C.fcfa(total)}) est plus petit que l'argent déjà reçu (${C.fcfa(o.paye)}).`);
  const c = d.commandes.find((x) => x.id === id), couts = new Map(o.lignes.map((l) => [l.produit.trim().toLowerCase(), l.coutUnitaire]));
  Object.assign(c, { dateLivraison: s.jour ?? null, heure: s.heure ?? null, fraisLivraison: frais, note: txt(s.note, 500), adresseLivraison: txt(s.adresse), modifieLe: t });
  d.lignes = d.lignes.filter((l) => l.commandeId !== id); ecrireLignes(d, id, s.lignes, c.activiteId);
  // Le coût figé le jour de la vente reste celui d'origine
  for (const l of d.lignes) if (l.commandeId === id && couts.get(l.produit.toLowerCase()) != null) l.coutUnitaire = couts.get(l.produit.toLowerCase());
  return c;
}
export function encaisser(d, id, montant, moyen = 'ESPECES', { t = Date.now(), forcer = false } = {}) {
  const o = op(d, id);
  exiger(!o.estDevis, "Un devis n'est pas une vente : acceptez-le d'abord."); exiger(!o.horsTotaux, 'Cette opération est annulée.');
  exiger(montant > 0, 'Écrivez le montant reçu.'); exiger(montant <= o.reste, `Il reste ${C.fcfa(o.reste)} à payer. Écrivez ce montant ou moins.`);
  if (!forcer && doublon(o.paiements.map((p) => [p.montant, p.date]), montant, t)) throw new Doublon(`Un paiement de ${C.fcfa(montant)} vient déjà d'être noté. Est-ce un autre paiement ?`);
  const nature = !o.realisee ? 'ACOMPTE' : montant >= o.reste && o.paye > 0 ? 'SOLDE' : 'PAIEMENT';
  const p = ajouter(d.paiements, { commandeId: id, montant, moyen, date: t, nature });
  journal(d, 'PAIEMENT_CLIENT', p.id, 'AJOUT', `${o.cliente.nom} · ${C.fcfa(montant)} · ${C.MOYENS[moyen]}`, t);
  return p;
}
export function supprimerPaiement(d, id, t = Date.now()) {
  const p = trouver(d.paiements, id, 'Ce paiement'), o = op(d, p.commandeId);
  exiger(o.paye - p.montant >= (o.acompteConserve || 0), "De l'argent est déjà rendu ou conservé sur cette opération : ce paiement ne peut pas être supprimé.");
  d.paiements = d.paiements.filter((x) => x.id !== id);
  journal(d, 'PAIEMENT_CLIENT', id, 'SUPPRESSION', `${o.cliente.nom} · ${C.fcfa(p.montant)} · ${C.MOYENS[p.moyen]}`, t, `${C.fcfa(p.montant)} le ${C.dateCourte(p.date)}`);
}
export function changerEtape(d, id, etape, t = Date.now()) {
  const c = trouver(d.commandes, id, 'Cette opération'), cat = categorieDe(d, c.activiteId);
  const abandons = c.type === 'DEVIS' ? ['REFUSE', 'EXPIRE'] : c.type === 'RENDEZ_VOUS' ? ['ABSENTE', 'ANNULEE'] : ['ANNULEE'];
  exiger([...C.etapesDe(c.type, cat), ...abandons].includes(etape), "Cette étape ne s'applique pas ici.");
  let r = c.realiseeLe;
  if (C.REALISEES.has(etape)) r ??= t; else if (C.REALISEES.has(c.etape) && !C.ABANDONS.has(etape)) r = null;
  if (C.REALISEES.has(c.etape) && C.ABANDONS.has(etape)) r = null;
  Object.assign(c, { etape, statut: C.statutDe(etape), realiseeLe: r, modifieLe: t });
}
export const annuler = (d, id, t) => changerEtape(d, id, d.commandes.find((c) => c.id === id)?.type === 'DEVIS' ? 'REFUSE' : 'ANNULEE', t);
export function reactiver(d, id, t = Date.now()) {
  const c = trouver(d.commandes, id, 'Cette opération'), etape = C.etapesDe(c.type, categorieDe(d, c.activiteId))[0];
  Object.assign(c, { etape, statut: C.statutDe(etape), realiseeLe: C.REALISEES.has(etape) ? c.realiseeLe ?? t : null, acompteConserve: 0, conserveLe: null, modifieLe: t });
}
export function rendre(d, id, montant, moyen = 'ESPECES', t = Date.now()) {
  const o = op(d, id);
  exiger(o.horsTotaux && !o.estDevis, 'Le remboursement se note sur une opération annulée.'); exiger(montant > 0, "Écrivez l'argent rendu."); exiger(montant <= o.aRendre, `Il reste ${C.fcfa(o.aRendre)} à rendre.`);
  return ajouter(d.paiements, { commandeId: id, montant: -montant, moyen, date: t, nature: 'REMBOURSEMENT' });
}
export function accepterDevis(d, id, t = Date.now()) {
  const c = trouver(d.commandes, id, 'Ce devis'), cat = categorieDe(d, c.activiteId);
  exiger(c.type === 'DEVIS' && c.etape === 'ENVOYE', 'Ce devis ne peut plus être accepté.');
  const type = C.typesDe(cat).find((x) => x !== 'DEVIS') ?? 'COMMANDE', etape = C.etapesDe(type, cat)[0];
  Object.assign(c, { type, etape, statut: C.statutDe(etape), realiseeLe: null, modifieLe: t });
}

// ---------- Argent ----------
export function depense(d, s, { t = Date.now(), forcer = false } = {}) {
  exiger(s.montant > 0, 'Écrivez le montant.'); exiger(C.DEPENSES[s.categorie], 'Choisissez pour quoi.'); const date = s.date ?? t; pasFutur(date, t);
  exiger(!s.id || !d.fournisseurs.paiements.some((p) => p.depenseId === s.id), "Cette dépense vient d'un paiement fournisseur : modifiez-la dans l'application Android.");
  if (!s.id && !forcer && doublon(d.depenses.map((x) => [x.montant, x.creeLe]), s.montant, t)) throw new Doublon(`Une dépense de ${C.fcfa(s.montant)} vient déjà d'être notée. Est-ce une autre dépense ?`);
  const v = { date, montant: s.montant, categorie: s.categorie, nature: C.DEPENSES[s.categorie][1], libelle: txt(s.libelle), moyen: s.moyen ?? 'ESPECES', modifieLe: t };
  if (s.id) { const x = trouver(d.depenses, s.id, 'Cette dépense'); Object.assign(x, v); journal(d, 'DEPENSE', x.id, 'MODIFICATION', C.DEPENSES[x.categorie][0], t); return x; }
  const x = ajouter(d.depenses, { ...v, activiteId: s.activiteId ?? activitePrincipale(d).id, creeLe: t, categoriePersoId: null, photo: null, perso: false });
  journal(d, 'DEPENSE', x.id, 'AJOUT', `${C.DEPENSES[x.categorie][0]} · ${C.fcfa(x.montant)}`, t);
  return x;
}
export function supprimerDepense(d, id, t = Date.now()) {
  exiger(!d.fournisseurs.paiements.some((p) => p.depenseId === id), "Cette dépense vient d'un paiement fournisseur : modifiez-la dans l'application Android.");
  const x = trouver(d.depenses, id, 'Cette dépense'); d.depenses = d.depenses.filter((y) => y.id !== id);
  journal(d, 'DEPENSE', id, 'SUPPRESSION', C.DEPENSES[x.categorie]?.[0] ?? 'Dépense', t, C.fcfa(x.montant));
}
export const resteARembourser = (d, pret) => Math.max(0, pret.montant - C.somme(d.financements.filter((f) => f.type === 'REMBOURSEMENT_PRET' && f.pretId === pret.id), (f) => f.montant));
export function entree(d, s, t = Date.now()) {
  exiger(s.montant > 0, 'Écrivez le montant.'); exiger(C.FINANCEMENTS[s.type] && s.type !== 'RETRAIT_PERSO', "D'où vient cet argent ?"); const date = s.date ?? t; pasFutur(date, t);
  if (s.type === 'PRET') exiger(txt(s.source), "Écrivez qui vous a prêté l'argent.");
  if (s.type === 'INVESTISSEMENT') exiger(txt(s.source), "Écrivez le nom de l'investisseur.");
  if (s.type === 'REMBOURSEMENT_PRET') {
    const p = d.financements.find((f) => f.id === s.pretId && f.type === 'PRET'); exiger(p, 'Choisissez le prêt remboursé.');
    exiger(s.montant <= resteARembourser(d, p), `Il ne reste que ${C.fcfa(resteARembourser(d, p))} à rembourser sur ce prêt.`);
  }
  return ajouter(d.financements, { type: s.type, montant: s.montant, date, moyen: s.moyen ?? 'ESPECES', motif: txt(s.motif), source: txt(s.source, 80), reference: '', pretId: s.type === 'REMBOURSEMENT_PRET' ? s.pretId : null, echeance: null, conditions: '', creeLe: t, modifieLe: t, activiteId: s.activiteId ?? activitePrincipale(d).id });
}
export function supprimerEntree(d, id) {
  const f = trouver(d.financements, id, 'Cette entrée');
  exiger(f.type !== 'PRET' || !d.financements.some((x) => x.pretId === id), "Ce prêt a des remboursements notés. Supprimez d'abord ces remboursements.");
  d.financements = d.financements.filter((x) => x.id !== id);
  d.argentPerso = d.argentPerso.filter((x) => x.financementId !== id);
}

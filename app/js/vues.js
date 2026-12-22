// Écrans de travail : accueil, vendre, commandes, produits, clients, argent, résultats, historique.
import * as C from './calculs.js';
import * as A from './actions.js';
import { S, agir } from './synchro.js';
import { h, i, haut, vide, champ, zone, choix, montantChamp, feuille, fermerFeuilles, confirmer, toast, $ } from './ui.js';

export const aller = (r) => { location.hash = '#/' + r; };
export let redessiner = () => {}; export const surDessin = (f) => { redessiner = f; };
const E = { periode: 'JOUR', bilan: 'MOIS', cache: localStorage.getItem('caisseCachee') === '1', q: '', filtre: 'tout', nb: 40, panier: [], mode: 'VENTE_DIRECTE', moyen: 'ESPECES', credit: false, saisie: {} };
export const viderEcrans = () => Object.assign(E, { periode: 'JOUR', bilan: 'MOIS', q: '', filtre: 'tout', nb: 40, panier: [], mode: 'VENTE_DIRECTE', moyen: 'ESPECES', credit: false, saisie: {} });

const f = C.fcfa, D = () => S.donnees, acts = () => D().activites, cat = (o) => (acts().find((a) => a.id === o?.activiteId) ?? A.activitePrincipale(D()))?.categorie;
let memo = {}; const ops = () => (memo.d === S.donnees ? memo.o : (memo = { d: S.donnees, o: C.operations(S.donnees) }).o);
const bil = (p) => C.bilan(D(), ops(), C.intervalle(p));
const lettre = (n) => [...String(n ?? '?').trim()][0]?.toUpperCase() ?? '?';
const quand = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
const jourTexte = (n) => { const e = n - C.jourEpoch(new Date()); return e === 0 ? "aujourd'hui" : e === 1 ? 'demain' : e === -1 ? 'hier' : quand(C.deJourEpoch(n).getTime()); };
const heureTexte = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const isoJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const jourDe = (t) => { const [a, m, j] = String(t || '').split('-').map(Number); return a ? C.jourEpoch(new Date(a, m - 1, j)) : null; };
/** Aujourd'hui = maintenant ; un autre jour = midi ce jour-là. */
const momentDe = (t) => { const j = jourDe(t); return j == null || j === C.jourEpoch(new Date()) ? Date.now() : C.deJourEpoch(j).getTime() + 12 * 3600e3; };
const heureDe = (t) => { const m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const puce = (a, v, t, on) => h`<button type="button" class="puce" data-a="${a}" data-v="${v}" aria-pressed="${on ? 'true' : 'false'}">${t}</button>`;
const montantOu = (t, quoi) => { const n = C.lireMontant(t); if (n == null) throw new A.Refus(`${quoi} : écrivez un nombre, par exemple 2500.`); return n; };
const facultatif = (t, quoi) => (String(t ?? '').trim() ? montantOu(t, quoi) : null);
/** Un même montant noté deux fois en une minute : on demande avant. */
async function avecDoublon(f1) {
  try { return await agir((d) => f1(d, false)); } catch (e) {
    if (!(e instanceof A.Doublon)) throw e;
    if (!(await confirmer('Noter une deuxième fois ?', e.message, 'Oui, la noter aussi', false))) return null;
    return agir((d) => f1(d, true));
  }
}
const ouvrirWa = (tel, texte) => {
  // Le message est seulement préparé : la personne le relit et l'envoie elle-même
  window.open(C.lienWhatsApp(tel, texte), '_blank', 'noopener');
};
const moyens = (a, choisi) => h`<div class="puces">${Object.entries(C.MOYENS).map(([k, t]) => puce(a, k, t, k === choisi))}</div>`;
const choixMoyen = (v = 'ESPECES') => choix('moyen', 'Payé comment ?', Object.entries(C.MOYENS), v);

const ligneOp = (o) => h`<a class="ligne" href="#/op/${o.id}"><span class="pastille">${lettre(o.cliente.nom)}</span><span class="milieu"><b>${o.cliente.nom}</b><small class="doux petit">N° ${o.id} · ${o.lignes.map((l) => l.produit).join(', ').slice(0, 60)}${o.dateLivraison != null && o.enCours ? h` · pour ${jourTexte(o.dateLivraison)}` : ''}</small></span><span class="droite">${f(o.total)}<br>${o.horsTotaux && !o.estDevis ? h`<span class="etat alerte">Annulée</span>` : o.estDevis ? h`<span class="etat or">Devis</span>` : o.reste > 0 ? h`<span class="etat or">Reste ${f(o.reste)}</span>` : o.enCours ? h`<span class="etat">${C.libelleEtape(o.etape, o.type, cat(o))}</span>` : h`<span class="etat">Payé</span>`}</span></a>`;

// ================= Accueil =================
function accueil() {
  const b = bil(E.periode), toutes = ops(), caisse = bil('TOUT').caisse, creances = toutes.filter((o) => o.creance > 0), cours = toutes.filter((o) => o.enCours);
  const arts = D().articles.filter((a) => !a.archive), m = (n) => (E.cache ? '••••' : f(n)), retard = cours.filter((o) => o.dateLivraison != null && o.dateLivraison < C.jourEpoch(new Date())).length;
  return h`<header class="haut"><button class="rond btnMenu" data-a="menu" aria-label="Ouvrir le menu">${i('menu')}</button><span class="plein"><img class="logo" src="${document.documentElement.dataset.theme === 'sombre' ? 'img/logo-clair.png' : 'img/logo-sombre.png'}" alt="MABOTIK"></span><h1 class="cache" tabindex="-1">Accueil</h1><a class="rond carteRond" href="#/avis" aria-label="Donner mon avis">${i('avis')}</a></header>
  <div class="deux"><div><section class="heros"><p class="sur">En caisse maintenant</p><button class="rond oeil" data-a="cacher" aria-label="${E.cache ? 'Montrer' : 'Cacher'} les montants">${i(E.cache ? 'oeilFerme' : 'oeil')}</button><p class="caisse">${E.cache ? '••••' : h`${C.nombre(caisse)} <small>${C.symbole()}</small>`}</p>
    <div class="segment">${[['JOUR', 'Jour'], ['SEMAINE', 'Semaine'], ['MOIS', 'Mois'], ['ANNEE', 'Année']].map(([k, t]) => h`<button data-a="periode" data-v="${k}" aria-pressed="${E.periode === k ? 'true' : 'false'}">${t}</button>`)}</div>
    <div class="trois"><div><small>Ventes</small><b>${m(b.ventes)}</b></div><div><small>Dépenses</small><b>${m(b.depenses)}</b></div><div><small>Bénéfice</small><b>${b.benefice == null ? h`<a href="#/resultats" class="petit" id="incomplet">À compléter</a>` : h`${b.etat === 'ESTIME' && !E.cache ? '≈ ' : ''}${m(b.benefice)}`}</b></div></div></section>
  <button class="btn" data-a="nouvelleVente" id="btnVendre">${i('vendre')} Vendre</button><div class="rangee btns"><button class="btn second" data-a="nouvelleCommande" data-v="">${i('plus')} ${C.libelleType(C.typesDe(cat())[0], cat())}</button><button class="btn second" data-a="depense">${i('moins')} Dépense</button></div>
  <section class="carte duo btns"><a href="#/commandes/recevoir"><small class="doux">À recevoir</small><b>${m(b.creances)}</b><small class="doux petit">${creances.length ? `${creances.length} à relancer` : 'Personne ne vous doit'}</small></a><a href="#/commandes/encours"><small class="doux">Commandes en cours</small><b>${cours.length}</b><small class="doux petit">${retard ? h`<span class="moins">${retard} en retard</span>` : cours.length ? 'À préparer' : 'Rien à livrer'}</small></a></section></div>
  <div>${arts.length ? h`<h2 class="titre">Mes produits <a href="#/produits">Tout voir</a></h2><div class="grille">${arts.slice(0, 4).map((a) => tuile(a, 'ajoutRapide'))}</div>` : h`<section class="carte vert"><h2 class="titre" id="sansMarge">Commencez par un produit</h2><p>Ajoutez ce que vous vendez, avec son prix. Ensuite, vendre prend deux touches.</p><a class="btn btns" href="#/produit/nouveau">${i('plus')} Ajouter un produit</a></section>`}
  ${toutes.length ? h`<h2 class="titre">Dernières opérations <a href="#/historique">Tout voir</a></h2><section class="carte">${[...toutes].sort((x, y) => y.dateCommande - x.dateCommande).slice(0, 4).map(ligneOp)}</section>` : ''}</div></div>`;
}
function tuile(a, action) {
  const n = E.panier.find((l) => l.articleId === a.id), s = a.type === 'PRODUIT' && a.suiviStock ? C.stock(a, D(), ops(), A.activitePrincipale(D())?.id) : null;
  return h`<button class="tuile ${n && action === 'ajout' ? 'choisi' : ''}" data-a="${action}" data-v="${a.id}"><span class="image">${lettre(a.nom)}</span>${s?.compte && s.bas ? h`<span class="etat alerte">${s.rupture ? 'Rupture' : 'Reste ' + C.quantite(s.mil, a.unite)}</span>` : ''}${n && action === 'ajout' ? h`<span class="nb">${C.quantite(n.mil)}</span>` : ''}<span class="bas"><b>${a.nom}</b><span class="prix">${f(a.prix)}${a.unite ? ' / ' + a.unite : ''}</span></span></button>`;
}

// ================= Vendre =================
const totalPanier = () => C.somme(E.panier, (l) => C.montantLigne(l.mil, l.prix));
const pieces = () => C.somme(E.panier, (l) => (l.mil % C.MILLE ? 1 : l.mil / C.MILLE));
function vendre() {
  const q = C.simple(E.q), arts = D().articles.filter((a) => !a.archive && (!q || C.simple(a.nom).includes(q))), modes = [['VENTE_DIRECTE', 'Vente tout de suite'], ...C.typesDe(cat()).map((t) => [t, C.libelleType(t, cat())])];
  return h`${haut(E.mode === 'VENTE_DIRECTE' ? 'Vendre' : `Nouvelle ${C.libelleType(E.mode, cat()).toLowerCase()}`)}<div class="puces defile">${modes.map(([k, t]) => puce('mode', k, t, E.mode === k))}</div>
  <input class="recherche" type="search" data-q placeholder="Chercher un produit" aria-label="Chercher un produit" value="${E.q}">
  <div class="grille btns" id="zoneListe">${arts.map((a) => tuile(a, 'ajout'))}<button class="tuile autre" data-a="ligneLibre"><span class="image">${i('plus')}</span><span class="bas"><b>Autre chose</b><span class="prix">Écrire le nom et le prix</span></span></button></div>
  ${E.panier.length ? h`<div class="barre"><a class="btn" href="#/panier"><span>Continuer · ${pieces()} ${pieces() > 1 ? 'articles' : 'article'}</span><span>${f(totalPanier())}</span></a></div>` : ''}`;
}
const listeClients = () => h`<datalist id="clients">${D().clientes.filter((c) => c.nom !== C.PASSAGE).slice(0, 300).map((c) => h`<option value="${c.nom}">${c.telephone}</option>`)}</datalist>`;
function panier() {
  if (!E.panier.length) return h`${haut('Panier', { retour: '#/vendre' })}${vide('vendre', 'Le panier est vide', 'Touchez un produit pour le vendre.')}<a class="btn" href="#/vendre">Choisir un produit</a>`;
  const v = E.mode === 'VENTE_DIRECTE', devis = E.mode === 'DEVIS', s = E.saisie, total = totalPanier();
  return h`${haut(v ? 'Encaisser' : C.libelleType(E.mode, cat()), { retour: '#/vendre' })}<form data-f="valider"><div class="deux"><div><section class="carte">${E.panier.map((l, n) => h`<div class="ligne"><span class="milieu"><b>${l.produit}</b><button type="button" class="texteBtn petit" data-a="prixLigne" data-v="${n}">${f(l.prix)}${l.unite ? ' / ' + l.unite : ''} ${i('crayon')}</button></span><span class="pas"><button type="button" data-a="moinsUn" data-v="${n}" aria-label="Enlever un ${l.produit}">−</button><input inputmode="decimal" data-qte="${n}" value="${C.quantite(l.mil)}" aria-label="Quantité de ${l.produit}"><button type="button" data-a="plusUn" data-v="${n}" aria-label="Ajouter un ${l.produit}">+</button></span></div>`)}</section>
  <section class="carte vert"><p>Total</p><p class="grand" id="total">${f(total)}</p></section></div><div>
  ${v ? h`<h2 class="titre">Payé comment ?</h2><div class="puces">${Object.entries(C.MOYENS).map(([k, t]) => puce('moyenPanier', k, t, !E.credit && k === E.moyen))}${puce('credit', '', 'Pas encore payé', E.credit)}</div>` : ''}
  ${v && !E.credit && E.moyen === 'ESPECES' ? montantChamp('billets', 'Billets reçus, pour la monnaie', { aide: '(facultatif)', valeur: s.billets, placeholder: 'Ex. : 10000' }) : ''}<p class="grand plus" id="rendre" aria-live="polite"></p>
  ${listeClients()}${champ('client', 'Client(e)', { aide: v && !E.credit ? '(facultatif)' : '', valeur: s.client, list: 'clients', autocomplete: 'off', maxlength: 80 })}${champ('telephone', 'Téléphone', { type: 'tel', aide: '(facultatif, pour WhatsApp)', valeur: s.telephone, autocomplete: 'off', maxlength: 30 })}
  ${v && E.credit ? montantChamp('avance', 'Argent déjà donné', { aide: '(0 si rien)', valeur: s.avance }) : ''}${v && E.credit ? choixMoyen(E.moyen) : ''}
  ${v ? '' : h`<div class="rangee">${champ('jour', 'Pour quel jour ?', { type: 'date', valeur: s.jour })}${champ('heure', 'Heure', { type: 'time', aide: '(facultatif)', valeur: s.heure })}</div>${devis ? '' : h`${montantChamp('avance', 'Avance reçue', { aide: '(facultatif)', valeur: s.avance })}${choixMoyen(E.moyen)}`}${montantChamp('frais', 'Frais de livraison', { aide: '(facultatif)', valeur: s.frais })}${champ('adresse', 'Adresse ou lieu', { aide: '(facultatif)', valeur: s.adresse, maxlength: 200 })}${zone('note', 'Note', { aide: '(facultatif)', valeur: s.note })}`}
  <p class="erreur" role="alert"></p><button class="btn">${i('ok')} ${v ? 'Valider la vente' : devis ? 'Enregistrer le devis' : 'Enregistrer'}</button></div></div></form>`;
}
function reussite(id) {
  const o = ops().find((x) => x.id === +id); if (!o) return accueil();
  const v = o.type === 'VENTE_DIRECTE';
  return h`<div class="reussite"><div class="rondVert">${i('ok')}</div><h1 class="titre" id="centre" tabindex="-1">${v ? 'Vente notée' : o.estDevis ? 'Devis enregistré' : 'Commande enregistrée'}</h1><p class="grand">${f(o.total)}</p><p class="doux">N° ${o.id} · ${o.cliente.nom}${o.reste > 0 && !o.estDevis ? ` · reste ${f(o.reste)}` : ''}</p></div>
  <div class="btns"><button class="btn wa" data-a="recu" data-v="${o.id}">${i('wa')} Envoyer le reçu par WhatsApp</button><a class="btn second" href="#/vendre">Nouvelle vente</a><a class="btn second" href="#/op/${o.id}">Voir le détail</a><a class="btn second" href="#/">Accueil</a></div><p class="doux petit btns">WhatsApp s'ouvre avec le message prêt. Vous le relisez et c'est vous qui l'envoyez.</p>`;
}

// ================= Commandes, détail d'une opération =================
function commandes(vue = 'encours') {
  const t = ops(), l = { encours: t.filter((o) => o.enCours).sort((a, b) => (a.dateLivraison ?? 1e9) - (b.dateLivraison ?? 1e9)), recevoir: t.filter((o) => o.creance > 0).sort((a, b) => a.dateCommande - b.dateCommande), devis: t.filter((o) => o.estDevis).sort((a, b) => b.id - a.id) }[vue] ?? [];
  return h`${haut('Commandes')}<nav class="onglets" aria-label="Voir">${[['encours', 'En cours'], ['recevoir', 'À recevoir'], ['devis', 'Devis']].map(([k, n]) => h`<a href="#/commandes/${k}" ${k === vue ? h`aria-current="page"` : ''}>${n}</a>`)}</nav>
  ${vue === 'recevoir' && l.length ? h`<section class="carte vert"><p>On vous doit</p><p class="grand">${f(C.somme(l, (o) => o.creance))}</p></section>` : ''}
  ${l.length ? h`<section class="carte">${l.map(ligneOp)}</section>` : vide('commandes', { encours: 'Aucune commande en cours', recevoir: "Personne ne vous doit d'argent", devis: 'Aucun devis' }[vue], vue === 'recevoir' ? 'Les ventes pas encore payées apparaissent ici.' : 'Touchez le bouton pour en noter une.')}
  <button class="btn flottant" data-a="nouvelleCommande" data-v="${vue === 'devis' ? 'DEVIS' : ''}">${i('plus')} Nouveau</button>`;
}
function operation(id) {
  const o = ops().find((x) => x.id === +id); if (!o) return h`${haut('Détail', { retour: '#/historique' })}${vide('recu', 'Opération introuvable', "Elle n'existe plus sur ce compte.")}`;
  const et = C.etapesDe(o.type, cat(o)), n = et.indexOf(o.etape), suite = o.enCours && n >= 0 ? et[n + 1] : null;
  return h`${haut(`${C.libelleType(o.type, cat(o))} n° ${o.id}`, { retour: '#/' + (o.estDevis ? 'commandes/devis' : o.enCours ? 'commandes/encours' : 'historique') })}
  <div class="deux"><div><section class="carte"><p class="doux">${o.cliente.nom === C.PASSAGE ? C.PASSAGE : h`<a href="#/client/${o.clienteId}">${o.cliente.nom}</a>`} · ${quand(o.dateCommande)}${o.numeroDevis ? ' · ' + o.numeroDevis : ''}</p><p class="grand">${f(o.total)}</p><span class="etat ${o.horsTotaux && !o.estDevis ? 'alerte' : ''}">${C.libelleEtape(o.etape, o.type, cat(o))}</span>${o.dateLivraison != null ? h` <span class="etat or">Pour ${jourTexte(o.dateLivraison)}${o.heure != null ? ' à ' + heureTexte(o.heure) : ''}</span>` : ''}${o.adresseLivraison ? h`<p class="btns">${o.adresseLivraison}</p>` : ''}${o.note ? h`<p class="btns doux">${o.note}</p>` : ''}</section>
  ${suite ? h`<button class="btn" data-a="etape" data-v="${o.id}" data-e="${suite}">${i('ok')} ${C.libelleEtape(suite, o.type, cat(o))}</button>` : ''}${o.type === 'DEVIS' && o.etape === 'ENVOYE' ? h`<button class="btn" data-a="accepter" data-v="${o.id}">${i('ok')} Le client(e) a accepté</button>` : ''}
  ${!o.horsTotaux && o.reste > 0 ? h`<button class="btn ${suite ? 'second' : ''}" data-a="encaisser" data-v="${o.id}">${i('argent')} Encaisser</button>` : ''}
  ${o.aRendre > 0 ? h`<section class="avisBandeau btns">${i('argent')}<p>Cette opération est annulée. Il reste <b>${f(o.aRendre)}</b> à rendre au client(e).</p></section><button class="btn" data-a="rendre" data-v="${o.id}">Noter l'argent rendu</button>` : ''}</div>
  <div><h2 class="titre">Produits</h2><section class="carte"><dl class="chiffres">${o.lignes.map((l) => h`<div><dt>${C.quantite(C.milliemes(l), l.unite)} × ${l.produit}</dt><dd>${f(C.montant(l))}</dd></div>`)}${o.fraisLivraison > 0 ? h`<div><dt>Livraison</dt><dd>${f(o.fraisLivraison)}</dd></div>` : ''}<div class="total"><dt>Total</dt><dd>${f(o.total)}</dd></div>${o.estDevis ? '' : h`<div><dt>Payé</dt><dd class="plus">${f(o.paye)}</dd></div>`}${o.reste > 0 && !o.horsTotaux ? h`<div><dt>Reste à payer</dt><dd class="moins">${f(o.reste)}</dd></div>` : ''}</dl></section>
  ${o.paiements.length ? h`<h2 class="titre">Paiements</h2><section class="carte">${[...o.paiements].sort((a, b) => a.date - b.date).map((p) => h`<div class="ligne"><span class="milieu"><b>${p.montant < 0 ? 'Argent rendu' : C.MOYENS[p.moyen]}</b><small class="doux petit">${quand(p.date)}</small></span><span class="droite ${p.montant < 0 ? 'moins' : 'plus'}">${f(p.montant)}</span><button class="rond" data-a="supprPaiement" data-v="${p.id}" aria-label="Supprimer ce paiement">${i('corbeille')}</button></div>`)}</section>` : ''}
  <button class="btn wa" data-a="recu" data-v="${o.id}">${i('wa')} ${o.estDevis ? 'Envoyer le devis' : 'Envoyer le reçu'}</button>${o.creance > 0 ? h`<button class="btn second" data-a="relancer" data-v="${o.id}">${i('wa')} Rappeler le reste à payer</button>` : ''}
  ${!o.horsTotaux || (o.estDevis && o.etape === 'ENVOYE') ? h`<button class="btn second" data-a="corriger" data-v="${o.id}">${i('crayon')} Corriger</button><button class="btn danger" data-a="annuler" data-v="${o.id}">${o.estDevis ? 'Devis refusé' : 'Annuler cette opération'}</button>` : h`<button class="btn second" data-a="reactiver" data-v="${o.id}">Remettre en cours</button>`}</div></div>`;
}

// ================= Produits =================
function produits() {
  const q = C.simple(E.q), l = D().articles.filter((a) => !!a.archive === (E.filtre === 'archives') && (!q || C.simple(a.nom).includes(q))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), p = A.activitePrincipale(D())?.id;
  return h`${haut('Produits')}<input class="recherche" type="search" data-q placeholder="Chercher un produit" aria-label="Chercher un produit" value="${E.q}"><div class="puces">${puce('filtre', 'tout', 'À vendre', E.filtre !== 'archives')}${puce('filtre', 'archives', 'Rangés', E.filtre === 'archives')}</div>
  <div id="zoneListe">${l.length ? h`<section class="carte">${l.map((a) => { const s = C.stock(a, D(), ops(), p); return h`<a class="ligne" href="#/produit/${a.id}"><span class="pastille">${lettre(a.nom)}</span><span class="milieu"><b>${a.nom}</b><small class="doux petit">${a.type === 'PRESTATION' ? 'Prestation' : s.compte ? h`${s.bas ? h`<span class="moins">${s.rupture ? 'Rupture de stock' : C.quantite(s.mil, a.unite) + ' en stock'}</span>` : C.quantite(s.mil, a.unite) + ' en stock'}` : 'Stock pas suivi'}${a.cout == null ? ' · coût à ajouter' : ''}</small></span><span class="droite">${f(a.prix)}</span></a>`; })}</section>` : vide('sac', q ? 'Rien trouvé' : 'Aucun produit', q ? 'Essayez un autre mot.' : 'Ajoutez ce que vous vendez, avec son prix.')}</div>
  <a class="btn flottant" href="#/produit/nouveau">${i('plus')} Produit</a>`;
}
function produit(id) {
  const n = id === 'nouveau', a = n ? {} : D().articles.find((x) => x.id === +id); if (!a) return h`${haut('Produit', { retour: '#/produits' })}${vide('sac', 'Produit introuvable', '')}`;
  const s = n ? null : C.stock(a, D(), ops(), A.activitePrincipale(D())?.id), marge = a.cout != null ? a.prix - a.cout : null, service = ['BEAUTE', 'SERVICES', 'EVENEMENTIEL'].includes(cat());
  return h`${haut(n ? 'Nouveau produit' : a.nom, { retour: '#/produits' })}<div class="deux"><form data-f="produit" data-v="${n ? '' : a.id}">
  ${choix('type', "C'est", [['PRODUIT', 'Un produit'], ['PRESTATION', 'Un service, une prestation']], a.type ?? (service ? 'PRESTATION' : 'PRODUIT'))}${champ('nom', 'Nom', { valeur: a.nom, required: true, maxlength: 80, autocomplete: 'off' })}
  <div class="rangee">${montantChamp('prix', 'Prix de vente', { valeur: a.prix, required: true })}${montantChamp('cout', 'Il vous coûte', { valeur: a.cout ?? '', aide: '(facultatif)' })}</div>
  ${choix('unite', 'Vendu', Object.entries(C.UNITES), a.unite ?? '')}${s?.compte ? '' : champ('stock', 'Combien en avez-vous ?', { aide: '(facultatif, pour suivre le stock)', inputmode: 'decimal', autocomplete: 'off' })}${champ('seuil', "M'avertir quand il en reste", { aide: '(facultatif)', inputmode: 'numeric', valeur: a.seuilAlerte ?? '' })}
  <p class="erreur" role="alert"></p><button class="btn">${i('ok')} Enregistrer</button></form>
  ${n ? h`<div></div>` : h`<div>${marge != null ? h`<section class="carte vert btns"><p>Vous gagnez par vente</p><p class="grand">${f(marge)}</p></section>` : h`<section class="avisBandeau btns">${i('argent')}<p>Ajoutez ce que ce produit vous coûte : MABOTIK calculera votre vrai bénéfice.</p></section>`}
  ${s.compte ? h`<section class="carte"><p class="doux">En stock</p><p class="grand">${C.quantite(s.mil, a.unite)}</p>${s.reserve ? h`<p class="doux petit">dont ${C.quantite(s.reserve, a.unite)} réservé pour des commandes</p>` : ''}<div class="btns"><button class="btn second" data-a="stock" data-v="${a.id}" data-e="ENTREE">${i('plus')} J'en ai reçu</button><button class="btn second" data-a="stock" data-v="${a.id}" data-e="PERTE">${i('moins')} Perdu ou abîmé</button><button class="btn second" data-a="stock" data-v="${a.id}" data-e="AJUSTEMENT">${i('crayon')} Je viens de compter</button></div></section>` : ''}
  <button class="btn ${a.archive ? 'second' : 'danger'} btns" data-a="archiver" data-v="${a.id}">${a.archive ? 'Remettre en vente' : 'Ne plus vendre ce produit'}</button></div>`}</div>`;
}

// ================= Clients =================
function clients() {
  const q = C.simple(E.q), t = ops(), l = D().clientes.filter((c) => c.nom !== C.PASSAGE && (!q || C.simple(c.nom + ' ' + c.telephone).includes(q))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const du = new Map(); for (const o of t) if (o.creance) du.set(o.clienteId, (du.get(o.clienteId) ?? 0) + o.creance);
  return h`${haut('Clients')}<input class="recherche" type="search" data-q placeholder="Chercher un nom, un numéro" aria-label="Chercher un client" value="${E.q}"><div id="zoneListe" class="btns">${l.length ? h`<section class="carte">${l.slice(0, 300).map((c) => h`<a class="ligne" href="#/client/${c.id}"><span class="pastille">${lettre(c.nom)}</span><span class="milieu"><b>${c.nom}</b><small class="doux petit">${c.telephone || 'Pas de numéro'}</small></span>${du.get(c.id) ? h`<span class="droite"><span class="etat or">Doit ${f(du.get(c.id))}</span></span>` : i('suite')}</a>`)}</section>` : vide('gens', q ? 'Rien trouvé' : 'Aucun client(e)', q ? 'Essayez un autre mot.' : 'Ils sont ajoutés tout seuls quand vous vendez en écrivant leur nom.')}</div><button class="btn flottant" data-a="client">${i('plus')} Client</button>`;
}
function client(id) {
  const c = D().clientes.find((x) => x.id === +id); if (!c) return h`${haut('Client', { retour: '#/clients' })}${vide('gens', 'Fiche introuvable', '')}`;
  const l = ops().filter((o) => o.clienteId === c.id).sort((a, b) => b.dateCommande - a.dateCommande), du = C.somme(l, (o) => o.creance), achats = C.somme(l.filter((o) => o.realisee), (o) => o.total);
  return h`${haut(c.nom, { retour: '#/clients' })}<section class="carte"><dl class="chiffres"><div><dt>Achats</dt><dd>${f(achats)}</dd></div><div><dt>Doit encore</dt><dd class="${du ? 'moins' : ''}">${f(du)}</dd></div></dl><p class="doux">${c.telephone || 'Pas de numéro'}${c.adresse ? ' · ' + c.adresse : ''}</p></section>
  ${C.numeroWhatsApp(c.telephone) ? h`<button class="btn wa" data-a="ecrire" data-v="${c.id}">${i('wa')} Écrire sur WhatsApp</button>` : ''}<button class="btn second" data-a="client" data-v="${c.id}">${i('crayon')} Modifier la fiche</button>
  <h2 class="titre">Historique</h2>${l.length ? h`<section class="carte">${l.slice(0, 100).map(ligneOp)}</section>` : h`<p class="doux">Rien pour le moment.</p><button class="btn danger btns" data-a="supprClient" data-v="${c.id}">Supprimer cette fiche</button>`}`;
}

// ================= Argent =================
const SORTIES = new Set(['REMBOURSEMENT_PRET', 'RETRAIT_PERSO']);
const ligneDep = (x) => h`<button class="ligne" data-a="depense" data-v="${x.id}"><span class="pastille moins">${i('sortie')}</span><span class="milieu"><b>${x.libelle || (D().categoriesPerso.find((c) => c.id === x.categoriePersoId)?.nom ?? C.DEPENSES[x.categorie]?.[0] ?? 'Dépense')}</b><small class="doux petit">${quand(x.date)} · ${C.MOYENS[x.moyen]}${x.perso ? ' · personnel' : ''}</small></span><span class="droite moins">−${f(x.montant)}</span></button>`;
const ligneFin = (x) => h`<button class="ligne" data-a="voirEntree" data-v="${x.id}"><span class="pastille ${SORTIES.has(x.type) ? 'moins' : ''}">${i(SORTIES.has(x.type) ? 'sortie' : 'entree')}</span><span class="milieu"><b>${C.FINANCEMENTS[x.type] ?? 'Argent'}</b><small class="doux petit">${quand(x.date)}${x.source ? ' · ' + x.source : ''}</small></span><span class="droite ${SORTIES.has(x.type) ? 'moins' : 'plus'}">${SORTIES.has(x.type) ? '−' : '+'}${f(x.montant)}</span></button>`;
function argent() {
  const it = C.intervalle(E.bilan), b = bil(E.bilan), l = [...D().depenses.filter((x) => C.contient(it, x.date)).map((x) => [x.date, ligneDep(x)]), ...D().financements.filter((x) => C.contient(it, x.date)).map((x) => [x.date, ligneFin(x)])].sort((a, z) => z[0] - a[0]);
  const prets = D().financements.filter((x) => x.type === 'PRET' && A.resteARembourser(D(), x) > 0);
  return h`${haut('Argent')}<section class="heros"><p class="sur">En caisse maintenant</p><p class="caisse">${C.nombre(bil('TOUT').caisse)} <small>${C.symbole()}</small></p><p class="petit" id="explique">Tout l'argent reçu, moins tout l'argent sorti.</p></section><div class="rangee"><button class="btn" data-a="depense">${i('moins')} Dépense</button><button class="btn second" data-a="entree">${i('plus')} Entrée d'argent</button></div>
  <div class="puces defile btns">${periodes('bilan')}</div><section class="carte"><dl class="chiffres"><div><dt>Reçu des clients</dt><dd class="plus">${f(b.encaisse)}</dd></div>${b.financements ? h`<div><dt>Autres entrées</dt><dd class="plus">${f(b.financements)}</dd></div>` : ''}<div><dt>Dépenses</dt><dd class="moins">${f(b.depenses)}</dd></div>${b.remboursementsPret ? h`<div><dt>Prêts remboursés</dt><dd class="moins">${f(b.remboursementsPret)}</dd></div>` : ''}${b.retraits ? h`<div><dt>Je me suis payé(e)</dt><dd class="moins">${f(b.retraits)}</dd></div>` : ''}</dl></section>
  ${prets.length ? h`<h2 class="titre">Prêts à rembourser</h2><section class="carte">${prets.map((p) => h`<div class="ligne"><span class="milieu"><b>${p.source}</b><small class="doux petit">Reste ${f(A.resteARembourser(D(), p))} sur ${f(p.montant)}</small></span><button class="texteBtn" data-a="rembourser" data-v="${p.id}">Rembourser</button></div>`)}</section>` : ''}
  <h2 class="titre">Mouvements</h2>${l.length ? h`<section class="carte">${l.slice(0, 200).map((x) => x[1])}</section>` : vide('argent', 'Rien sur cette période', 'Notez vos dépenses pour connaître votre vrai bénéfice.')}`;
}
const periodes = () => [['JOUR', "Aujourd'hui"], ['SEMAINE', 'Semaine'], ['MOIS', 'Mois'], ['MOIS_DERNIER', 'Mois dernier'], ['ANNEE', 'Année'], ['TOUT', 'Depuis le début']].map(([k, t]) => puce('bilan', k, t, E.bilan === k));

// ================= Résultats =================
function resultats() {
  const b = bil(E.bilan), av = C.precedente(E.bilan), avant = av && C.bilan(D(), ops(), av), max = Math.max(1, ...b.produits.slice(0, 5).map((p) => p.ventes)), evo = avant?.ventes ? Math.round(((b.ventes - avant.ventes) * 100) / avant.ventes) : null;
  return h`${haut('Résultats')}<div class="puces defile">${periodes()}</div>${b.nbVentes || b.depenses ? h`<div class="deux"><div><section class="carte vert"><p>${b.benefice == null ? 'Bénéfice' : b.benefice >= 0 ? 'Vous avez gagné' : 'Vous avez perdu'}${b.etat === 'ESTIME' ? ' environ' : ''}</p><p class="grand">${b.benefice == null ? 'À compléter' : f(Math.abs(b.benefice))}</p><p class="petit">${b.etat === 'CALCULE' ? 'Calculé avec tous vos coûts.' : b.etat === 'ESTIME' ? `Estimation : le coût est connu pour ${b.couverture} % de vos ventes.` : 'Il manque le coût de trop de produits. MABOTIK préfère ne pas inventer un chiffre.'}</p></section>
  ${b.manque.length ? h`<section class="avisBandeau">${i('sac')}<p>Coût à ajouter : ${b.manque.slice(0, 4).join(', ')}${b.manque.length > 4 ? '…' : ''}. <a href="#/produits">Compléter</a></p></section>` : ''}
  <section class="carte"><dl class="chiffres"><div><dt>Ventes (${b.nbVentes})</dt><dd>${f(b.ventes)}</dd></div><div><dt>Coût de ce qui est vendu</dt><dd>${b.coutVentes == null ? '?' : '−' + f(b.coutVentes)}</dd></div><div><dt>Charges</dt><dd>−${f(b.charges)}</dd></div>${b.pertes ? h`<div><dt>Pertes de stock</dt><dd>−${f(b.pertes)}</dd></div>` : ''}${b.conserves ? h`<div><dt>Avances gardées</dt><dd>${f(b.conserves)}</dd></div>` : ''}<div class="total"><dt>Bénéfice</dt><dd>${b.benefice == null ? '?' : f(b.benefice)}</dd></div></dl>${evo != null ? h`<p class="doux petit">Période d'avant, complète : ${f(avant.ventes)} de ventes (${evo >= 0 ? '+' : '−'}${Math.abs(evo)} %).</p>` : ''}</section></div>
  <div>${b.produits.length ? h`<h2 class="titre">Ce qui se vend le mieux</h2><section class="carte barres">${b.produits.slice(0, 5).map((p) => h`<div><dl class="chiffres"><div><dt>${p.nom}</dt><dd>${f(p.ventes)}</dd></div></dl><i data-l="${Math.round((p.ventes * 100) / max)}"></i></div>`)}</section>` : ''}
  ${Object.keys(b.parMoyen).length ? h`<h2 class="titre">Argent reçu</h2><section class="carte"><dl class="chiffres">${Object.entries(b.parMoyen).sort((x, y) => y[1] - x[1]).map(([k, v]) => h`<div><dt>${C.MOYENS[k] ?? k}</dt><dd>${f(v)}</dd></div>`)}</dl></section>` : ''}
  ${b.depenses ? h`<h2 class="titre">Dépenses</h2><section class="carte"><dl class="chiffres">${Object.entries(b.parCategorie).sort((x, y) => y[1] - x[1]).map(([k, v]) => h`<div><dt>${C.DEPENSES[k]?.[0] ?? k}</dt><dd>${f(v)}</dd></div>`)}</dl></section>` : ''}</div></div>` : vide('barres', 'Pas encore de chiffres', 'Vos résultats apparaissent dès la première vente de la période.')}`;
}

// ================= Historique =================
function historique() {
  const q = C.simple(E.q), F = E.filtre, l = [];
  if (F !== 'depenses') for (const o of ops()) if (!q || C.simple(`${o.cliente.nom} ${o.id} ${o.lignes.map((x) => x.produit).join(' ')}`).includes(q)) l.push([o.dateCommande, () => ligneOp(o)]);
  if (F !== 'ventes') { for (const x of D().depenses) if (!q || C.simple(`${x.libelle} ${C.DEPENSES[x.categorie]?.[0]}`).includes(q)) l.push([x.date, () => ligneDep(x)]); if (F === 'tout' && !q) for (const x of D().financements) l.push([x.date, () => ligneFin(x)]); }
  l.sort((a, b) => b[0] - a[0]);
  return h`${haut('Historique')}<input class="recherche" type="search" data-q placeholder="Client, produit, numéro" aria-label="Chercher" value="${E.q}"><div class="puces">${puce('filtre', 'tout', 'Tout', !['ventes', 'depenses'].includes(F))}${puce('filtre', 'ventes', 'Ventes', F === 'ventes')}${puce('filtre', 'depenses', 'Dépenses', F === 'depenses')}</div>
  <div id="zoneListe">${l.length ? h`<section class="carte">${l.slice(0, E.nb).map((x) => x[1]())}</section>${l.length > E.nb ? h`<button class="btn second" data-a="plusDe">Voir la suite</button>` : ''}` : vide('recu', q ? 'Rien trouvé' : 'Historique vide', q ? 'Essayez un autre mot.' : 'Vos ventes et vos dépenses apparaissent ici.')}</div>`;
}

export const vues = { '': accueil, vendre, panier, ok: reussite, commandes, op: operation, produits, produit, clients, client, argent, resultats, historique };
export const nouvellePage = () => { E.q = ''; E.filtre = 'tout'; E.nb = 40; };

// ================= Gestes =================
const garderSaisie = () => { const fo = $('form[data-f=valider]'); if (fo) Object.assign(E.saisie, Object.fromEntries(new FormData(fo))); };
const ajout = (id, mode) => {
  const a = D().articles.find((x) => x.id === +id), l = E.panier.find((x) => x.articleId === a.id);
  if (mode) E.mode = mode;
  if (l) l.mil += C.MILLE; else E.panier.push({ articleId: a.id, produit: a.nom, mil: C.MILLE, prix: a.prix, unite: a.unite ?? '', activiteId: a.activiteId });
};
const op = (id) => ops().find((o) => o.id === +id);
export const gestes = {
  cacher() { E.cache = !E.cache; localStorage.setItem('caisseCachee', E.cache ? '1' : '0'); redessiner(); },
  periode: (e) => { E.periode = e.dataset.v; redessiner(); }, bilan: (e) => { E.bilan = e.dataset.v; redessiner(); }, filtre: (e) => { E.filtre = e.dataset.v; redessiner(); }, plusDe() { E.nb += 40; redessiner(); },
  mode: (e) => { E.mode = e.dataset.v; redessiner(); }, ajout: (e) => { ajout(e.dataset.v); redessiner(); }, ajoutRapide: (e) => { ajout(e.dataset.v, 'VENTE_DIRECTE'); aller('panier'); },
  nouvelleVente: () => { E.mode = 'VENTE_DIRECTE'; aller('vendre'); },
  nouvelleCommande: (e) => { E.mode = e.dataset.v && C.typesDe(cat()).includes('DEVIS') ? 'DEVIS' : C.typesDe(cat())[0]; aller('vendre'); },
  plusUn: (e) => { garderSaisie(); E.panier[e.dataset.v].mil += C.MILLE; redessiner(); },
  moinsUn: (e) => { garderSaisie(); const l = E.panier[e.dataset.v]; if (l.mil > C.MILLE) l.mil -= C.MILLE; else E.panier.splice(e.dataset.v, 1); redessiner(); },
  moyenPanier: (e) => { garderSaisie(); E.moyen = e.dataset.v; E.credit = false; redessiner(); }, credit() { garderSaisie(); E.credit = true; redessiner(); },
  ligneLibre() { feuille('Autre chose', h`<form data-f="ligneLibre">${champ('produit', 'Quoi ?', { required: true, maxlength: 80, autocomplete: 'off' })}${montantChamp('prix', 'Prix', { required: true })}<p class="erreur" role="alert"></p><button class="btn">Ajouter</button></form>`); },
  prixLigne(e) { garderSaisie(); const l = E.panier[e.dataset.v]; feuille(l.produit, h`<form data-f="prixLigne" data-v="${e.dataset.v}">${montantChamp('prix', 'Prix pour cette vente', { valeur: l.prix, required: true })}<p class="erreur" role="alert"></p><button class="btn">Valider</button></form>`); },
  recu: (e) => { const o = op(e.dataset.v); ouvrirWa(o.cliente.telephone, C.messageRecu(o, D().profil, D().reglages)); }, relancer: (e) => { const o = op(e.dataset.v); ouvrirWa(o.cliente.telephone, C.messageRelance(o, D().profil, D().reglages)); },
  ecrire: (e) => { const c = D().clientes.find((x) => x.id === +e.dataset.v); ouvrirWa(c.telephone, `Bonjour ${c.nom},\n`); },
  async etape(e) { await agir((d) => A.changerEtape(d, +e.dataset.v, e.dataset.e)); redessiner(); toast('C’est noté'); }, async accepter(e) { await agir((d) => A.accepterDevis(d, +e.dataset.v)); redessiner(); toast('Devis accepté'); },
  async reactiver(e) { await agir((d) => A.reactiver(d, +e.dataset.v)); redessiner(); },
  async annuler(e) {
    const o = op(e.dataset.v); if (!(await confirmer(o.estDevis ? 'Devis refusé ?' : 'Annuler cette opération ?', o.estDevis ? 'Il reste visible dans vos devis.' : `Elle ne comptera plus dans vos ventes.${o.paye > 0 ? ` Vous avez reçu ${f(o.paye)} : MABOTIK vous rappellera de rendre l'argent.` : ''}`, 'Oui'))) return;
    await agir((d) => A.annuler(d, o.id)); redessiner();
  },
  encaisser(e) { const o = op(e.dataset.v); feuille('Encaisser', h`<p class="doux">${o.cliente.nom} doit encore ${f(o.reste)}.</p><form data-f="encaisser" data-v="${o.id}">${montantChamp('montant', 'Montant reçu', { valeur: o.reste, required: true })}${choixMoyen()}<p class="erreur" role="alert"></p><button class="btn">${i('ok')} Noter le paiement</button></form>`); },
  rendre(e) { const o = op(e.dataset.v); feuille('Argent rendu', h`<form data-f="rendre" data-v="${o.id}">${montantChamp('montant', 'Montant rendu', { valeur: o.aRendre, required: true })}${choixMoyen()}<p class="erreur" role="alert"></p><button class="btn">${i('ok')} Noter</button></form>`); },
  async supprPaiement(e) { if (!(await confirmer('Supprimer ce paiement ?', 'La caisse et le reste à payer seront recalculés.', 'Supprimer'))) return; await agir((d) => A.supprimerPaiement(d, +e.dataset.v)); redessiner(); },
  corriger(e) {
    const o = op(e.dataset.v); feuille('Corriger', h`<form data-f="corriger" data-v="${o.id}">${o.lignes.map((l, n) => h`<fieldset class="carte"><legend class="cache">${l.produit}</legend><p><b>${l.produit}</b></p><div class="rangee">${champ('q' + n, 'Quantité', { inputmode: 'decimal', valeur: C.quantite(C.milliemes(l)), aide: '(0 = enlever)' })}${montantChamp('p' + n, 'Prix', { valeur: l.prixUnitaire })}</div></fieldset>`)}${o.type === 'VENTE_DIRECTE' ? '' : h`<div class="rangee">${champ('jour', 'Pour quel jour ?', { type: 'date', valeur: o.dateLivraison == null ? '' : isoJour(C.deJourEpoch(o.dateLivraison)) })}${champ('heure', 'Heure', { type: 'time', valeur: o.heure == null ? '' : heureTexte(o.heure) })}</div>${champ('adresse', 'Adresse ou lieu', { valeur: o.adresseLivraison, maxlength: 200 })}`}${montantChamp('frais', 'Frais de livraison', { valeur: o.fraisLivraison || '' })}${zone('note', 'Note', { valeur: o.note })}<p class="erreur" role="alert"></p><button class="btn">Enregistrer</button></form>`);
  },
  client(e) { const c = D().clientes.find((x) => x.id === +e.dataset.v) ?? {}; feuille(c.id ? 'Modifier la fiche' : 'Nouveau client(e)', h`<form data-f="client" data-v="${c.id ?? ''}">${champ('nom', 'Nom', { valeur: c.nom, required: true, maxlength: 80, autocomplete: 'off' })}${champ('telephone', 'Téléphone', { type: 'tel', valeur: c.telephone, maxlength: 30, autocomplete: 'off' })}${champ('adresse', 'Adresse', { aide: '(facultatif)', valeur: c.adresse, maxlength: 200, autocomplete: 'off' })}<p class="erreur" role="alert"></p><button class="btn">Enregistrer</button></form>`); },
  async supprClient(e) { if (!(await confirmer('Supprimer cette fiche ?', 'Ce client(e) n’a aucune opération.', 'Supprimer'))) return; await agir((d) => A.supprimerClient(d, +e.dataset.v)); aller('clients'); },
  async archiver(e) { const a = D().articles.find((x) => x.id === +e.dataset.v); await agir((d) => A.archiver(d, a.id, !a.archive)); aller('produits'); toast(a.archive ? 'Remis en vente' : 'Rangé. Vos anciennes ventes ne changent pas.'); },
  stock(e) { const a = D().articles.find((x) => x.id === +e.dataset.v), t = e.dataset.e; feuille({ ENTREE: "J'en ai reçu", PERTE: 'Perdu ou abîmé', AJUSTEMENT: 'Je viens de compter' }[t], h`<form data-f="stock" data-v="${a.id}" data-e="${t}">${champ('qte', t === 'AJUSTEMENT' ? 'Combien en avez-vous vraiment ?' : 'Combien ?', { inputmode: 'decimal', required: true, autocomplete: 'off' })}${champ('motif', 'Note', { aide: '(facultatif)', maxlength: 200 })}${t === 'ENTREE' ? h`<p class="doux petit">Si vous avez payé cette marchandise, notez aussi la dépense « Achat de marchandises ».</p>` : ''}<p class="erreur" role="alert"></p><button class="btn btns">Enregistrer</button></form>`); },
  depense(e) {
    const x = D().depenses.find((y) => y.id === +e.dataset.v) ?? {}; if (x.perso) { toast("Cette dépense personnelle se modifie dans l'application Android."); return; }
    feuille(x.id ? 'Modifier la dépense' : 'Noter une dépense', h`<form data-f="depense" data-v="${x.id ?? ''}">${montantChamp('montant', 'Montant', { valeur: x.montant, required: true })}${choix('categorie', 'Pour quoi ?', Object.entries(C.DEPENSES).map(([k, v]) => [k, v[0]]), x.categorie ?? 'ACHAT_MARCHANDISES')}${champ('libelle', 'Précision', { aide: '(facultatif)', valeur: x.libelle, maxlength: 200, autocomplete: 'off' })}${choixMoyen(x.moyen)}${champ('jour', 'Quel jour ?', { type: 'date', valeur: isoJour(new Date(x.date ?? Date.now())), max: isoJour(new Date()) })}<p class="erreur" role="alert"></p><button class="btn">${i('ok')} Enregistrer</button>${x.id ? h`<button type="button" class="btn danger" data-a="supprDepense" data-v="${x.id}">Supprimer</button>` : ''}</form>`);
  },
  async supprDepense(e) { if (!(await confirmer('Supprimer cette dépense ?', 'La caisse sera recalculée.', 'Supprimer'))) return; await agir((d) => A.supprimerDepense(d, +e.dataset.v)); fermerFeuilles(); redessiner(); toast('Dépense supprimée'); },
  entree() { feuille("Entrée d'argent", h`<p class="doux">Pas une vente : l'argent que vous mettez, un prêt, une aide.</p><form data-f="entree">${montantChamp('montant', 'Montant', { required: true })}${choix('type', "D'où vient cet argent ?", ['APPORT', 'PRET', 'INVESTISSEMENT', 'SUBVENTION', 'AUTRE_ENTREE'].map((k) => [k, C.FINANCEMENTS[k]]), 'APPORT')}${champ('source', 'De qui ?', { aide: '(obligatoire pour un prêt)', maxlength: 80, autocomplete: 'off' })}${choixMoyen()}${champ('jour', 'Quel jour ?', { type: 'date', valeur: isoJour(new Date()), max: isoJour(new Date()) })}<p class="erreur" role="alert"></p><button class="btn">${i('ok')} Enregistrer</button></form>`); },
  rembourser(e) { const p = D().financements.find((x) => x.id === +e.dataset.v); feuille('Rembourser le prêt', h`<p class="doux">Reste ${f(A.resteARembourser(D(), p))} à rendre à ${p.source}.</p><form data-f="entree" data-v="${p.id}">${montantChamp('montant', 'Montant rendu', { required: true })}${choixMoyen()}<p class="erreur" role="alert"></p><button class="btn">${i('ok')} Enregistrer</button></form>`); },
  async voirEntree(e) { const x = D().financements.find((y) => y.id === +e.dataset.v); if (!(await confirmer(C.FINANCEMENTS[x.type], `${f(x.montant)} le ${quand(x.date)}${x.source ? ' · ' + x.source : ''}. Voulez-vous supprimer cette ligne ? La caisse sera recalculée.`, 'Supprimer'))) return; await agir((d) => A.supprimerEntree(d, x.id)); redessiner(); toast('Supprimé'); },
};

// ================= Formulaires =================
export const formulaires = {
  ligneLibre(v) { const produit = v.produit.trim(); if (!produit) throw new A.Refus('Écrivez le nom.'); const prix = montantOu(v.prix, 'Prix'); if (!prix) throw new A.Refus('Mettez le prix.'); E.panier.push({ articleId: null, produit, mil: C.MILLE, prix, unite: '' }); fermerFeuilles(); redessiner(); },
  prixLigne(v, fo) { const p = montantOu(v.prix, 'Prix'); if (!p) throw new A.Refus('Mettez le prix.'); E.panier[fo.dataset.v].prix = p; fermerFeuilles(); redessiner(); },
  async valider(v) {
    const total = totalPanier(), direct = E.mode === 'VENTE_DIRECTE', nom = (v.client ?? '').trim(), avance = direct && !E.credit ? total : facultatif(v.avance, 'Argent reçu') ?? 0;
    const connu = D().clientes.find((c) => nom && C.simple(c.nom) === C.simple(nom) && (!v.telephone?.trim() || !c.telephone || c.telephone === v.telephone.trim()));
    const c = await agir((d) => A.noter(d, { type: E.mode, lignes: E.panier, clienteId: connu?.id, nouveau: nom, telephone: v.telephone?.trim(), avance, moyen: direct && !E.credit ? E.moyen : v.moyen, frais: facultatif(v.frais, 'Frais de livraison') ?? 0, jour: jourDe(v.jour), heure: heureDe(v.heure), adresse: v.adresse, note: v.note, activiteId: E.panier.find((l) => l.activiteId)?.activiteId }));
    if (connu && !connu.telephone && v.telephone?.trim()) await agir((d) => A.client(d, { ...connu, telephone: v.telephone }));
    Object.assign(E, { panier: [], saisie: {}, credit: false, moyen: 'ESPECES', mode: 'VENTE_DIRECTE' }); location.replace('#/ok/' + c.id);
  },
  async produit(v, fo) {
    const st = v.stock?.trim() ? C.lireQuantite(v.stock) : null; if (v.stock?.trim() && st == null) throw new A.Refus('Quantité en stock : écrivez un nombre.');
    await agir((d) => A.produit(d, { id: fo.dataset.v ? +fo.dataset.v : undefined, type: v.type, nom: v.nom, prix: montantOu(v.prix, 'Prix'), cout: facultatif(v.cout, 'Coût'), unite: v.unite, categorieProduit: D().articles.find((a) => a.id === +fo.dataset.v)?.categorieProduit, activiteId: D().articles.find((a) => a.id === +fo.dataset.v)?.activiteId, stockDepart: st, seuilAlerte: facultatif(v.seuil, "M'avertir") }));
    aller('produits'); toast('Produit enregistré');
  },
  async client(v, fo) { const c = await agir((d) => A.client(d, { id: fo.dataset.v ? +fo.dataset.v : undefined, ...v })); fermerFeuilles(); if (fo.dataset.v) redessiner(); else aller('client/' + c.id); toast('Fiche enregistrée'); },
  async encaisser(v, fo) { const m = montantOu(v.montant, 'Montant'); if (!(await avecDoublon((d, forcer) => A.encaisser(d, +fo.dataset.v, m, v.moyen, { forcer })))) return; fermerFeuilles(); redessiner(); toast('Paiement noté'); },
  async rendre(v, fo) { await agir((d) => A.rendre(d, +fo.dataset.v, montantOu(v.montant, 'Montant'), v.moyen)); fermerFeuilles(); redessiner(); toast('Argent rendu noté'); },
  async corriger(v, fo) {
    const o = op(fo.dataset.v), lignes = o.lignes.map((l, n) => { const q = C.lireQuantite(v['q' + n]); if (q == null) throw new A.Refus(`« ${l.produit} » : vérifiez la quantité.`); return { produit: l.produit, articleId: l.articleId, unite: l.unite, mil: q, prix: montantOu(v['p' + n], `Prix de « ${l.produit} »`) }; }).filter((l) => l.mil > 0);
    const direct = o.type === 'VENTE_DIRECTE';
    await agir((d) => A.corriger(d, o.id, { lignes, frais: facultatif(v.frais, 'Frais') ?? 0, note: v.note, jour: direct ? o.dateLivraison : jourDe(v.jour), heure: direct ? o.heure : heureDe(v.heure), adresse: direct ? o.adresseLivraison : v.adresse })); fermerFeuilles(); redessiner(); toast('Corrigé');
  },
  async stock(v, fo) { const q = C.lireQuantite(v.qte); if (q == null) throw new A.Refus('Écrivez un nombre.'); await agir((d) => A.mouvement(d, { articleId: +fo.dataset.v, type: fo.dataset.e, mil: q, motif: v.motif })); fermerFeuilles(); redessiner(); toast('Stock mis à jour'); },
  async depense(v, fo) { const montant = montantOu(v.montant, 'Montant'), id = fo.dataset.v ? +fo.dataset.v : undefined, x = D().depenses.find((y) => y.id === id), date = x && isoJour(new Date(x.date)) === v.jour ? x.date : momentDe(v.jour); if (!(await avecDoublon((d, forcer) => A.depense(d, { id, montant, categorie: v.categorie, libelle: v.libelle, moyen: v.moyen, date }, { forcer })))) return; fermerFeuilles(); redessiner(); toast('Dépense notée'); },
  async entree(v, fo) { const pret = fo.dataset.v; await agir((d) => A.entree(d, { type: pret ? 'REMBOURSEMENT_PRET' : v.type, pretId: pret ? +pret : null, montant: montantOu(v.montant, 'Montant'), source: v.source, moyen: v.moyen, date: momentDe(v.jour) })); fermerFeuilles(); redessiner(); toast('C’est noté'); },
};
/** Recherche, quantités et monnaie pendant la frappe. */
export function frappe(el) {
  if (el.dataset.q !== undefined && el.matches('[data-q]')) { E.q = el.value; redessiner(true); return; }
  if (el.dataset.qte !== undefined) { const q = C.lireQuantite(el.value), l = E.panier[el.dataset.qte]; if (q > 0) l.mil = q; $('#total').textContent = f(totalPanier()); }
  if (el.name === 'billets' || el.dataset.qte !== undefined) { const b = C.lireMontant($('[name=billets]')?.value), t = totalPanier(); $('#rendre').textContent = b == null || !b ? '' : b >= t ? `À rendre : ${f(b - t)}` : `Il manque ${f(t - b)}`; }
}

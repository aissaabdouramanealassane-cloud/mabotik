// Bêta-test : donner son avis, retrouver ses avis, et espace administrateur.
// La protection des avis est faite par les règles du serveur (firestore.rules), pas par cet écran.
import * as N from './nuage.js';
import { S } from './synchro.js';
import { CATEGORIES } from './calculs.js';
import { activitePrincipale, Refus } from './actions.js';
import { VERSION_WEB } from './config.js';
import { h, i, haut, vide, champ, zone, choix, feuille, fermerFeuilles, confirmer, toast, $ } from './ui.js';
import { redessiner } from './vues.js';

export const FONCTIONS = { vendre: 'Vendre', commandes: 'Commandes', produits: 'Produits et stock', clients: 'Clients', argent: 'Argent', resultats: 'Résultats', historique: 'Historique' };
const PARTIES = { ...FONCTIONS, compte: 'Créer mon compte', whatsapp: 'Reçus WhatsApp', telephone: 'Mes données entre téléphone et web' };
export const PAR_DEFAUT = { actif: true, inscriptions: true, debut: null, fin: null, fonctions: {} };
export const B = { config: { ...PAR_DEFAUT }, testeur: null, admin: false, page: '' };

export async function chargerConfig() {
  try { const c = await N.lireBeta(); if (c) { B.config = { ...PAR_DEFAUT, ...c }; localStorage.setItem('beta', JSON.stringify(B.config)); } } catch { const c = localStorage.getItem('beta'); if (c) B.config = { ...PAR_DEFAUT, ...JSON.parse(c) }; }
}
const finie = () => B.config.fin != null && Date.now() > B.config.fin;
export const enBeta = () => B.config.actif && !finie();
export const inscriptionsOuvertes = () => B.config.inscriptions && !finie();
export const ouverte = (f) => B.admin || B.config.fonctions?.[f] !== false;
const metier = () => activitePrincipale(S.donnees ?? { activites: [] })?.categorie ?? '';
const jour = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
/** Aucune donnée commerciale, ni nom, ni email : seulement le métier, le pays et les dates. */
export async function inscrire(compte) {
  const t = Date.now(), fiche = { creeLe: t, derniereActivite: t, metier: metier(), pays: S.donnees?.reglages?.pays ?? 'NE', version: VERSION_WEB, beta: enBeta() };
  await N.inscrireTesteur(compte.uid, fiche); B.testeur = fiche;
}
export async function noterVisite(compte) {
  try {
    B.testeur = await N.lireTesteur(compte.uid);
    if (!B.testeur) { if (inscriptionsOuvertes()) await inscrire(compte); } else if (Date.now() - B.testeur.derniereActivite > 6 * 3600e3) { const { creeLe, beta } = B.testeur; B.testeur = { creeLe, beta, derniereActivite: Date.now(), metier: metier(), pays: S.donnees?.reglages?.pays ?? 'NE', version: VERSION_WEB }; await N.majTesteur(compte.uid, B.testeur); }
    await N.noterPassage(compte.uid, compte.creeLe, VERSION_WEB);
  } catch { /* sans importance pour la personne : on réessaiera à la prochaine visite */ }
}

// ================= Donner mon avis =================
const etoiles = (nom, titre, obligatoire) => h`<fieldset class="etoiles" data-etoiles><legend>${titre}</legend>${[1, 2, 3, 4, 5].map((n) => h`<label>★<input type="radio" name="${nom}" value="${n}" aria-label="${n} sur 5" ${obligatoire ? h`required` : ''}></label>`)}</fieldset>`;
const cases = (nom, titre) => h`<fieldset class="etoiles"><legend>${titre}</legend><div class="puces">${Object.entries(PARTIES).map(([k, t]) => h`<button type="button" class="puce" data-a="cocher" data-nom="${nom}" data-v="${k}" aria-pressed="false">${t}</button>`)}</div></fieldset>`;
let image = null, dessin = null;
export function avis() {
  image = null; dessin = null;
  return h`${haut('Donner mon avis')}<p class="doux">Dites les choses comme elles sont : c'est comme ça que MABOTIK s'améliore. Seule l'équipe MABOTIK lit votre avis.</p><form data-f="avis" class="btns">
  ${etoiles('note', 'Votre note', true)}${etoiles('facilite', "C'est facile à utiliser ?", false)}${cases('apprecie', "Ce que j'aime")}${cases('difficile', "Ce qui est difficile")}
  ${zone('bugs', 'Quelque chose ne marche pas ?', { max: 2000, aide: '(facultatif)' })}${zone('difficultes', "Qu'est-ce qui vous a bloqué(e) ?", { max: 2000, aide: '(facultatif)' })}${zone('ameliorations', "Que faut-il améliorer ?", { max: 2000, aide: '(facultatif)' })}${zone('souhaits', 'Que manque-t-il pour votre travail ?', { max: 2000, aide: '(facultatif)' })}
  ${champ('contact', 'WhatsApp, si vous voulez une réponse', { type: 'tel', aide: '(facultatif)', maxlength: 80 })}
  <label class="champ">Joindre une capture d'écran <small>(facultatif)</small><input type="file" accept="image/*" data-capture></label><div id="zoneCapture"></div>
  <p class="erreur" role="alert"></p><button class="btn">${i('ok')} Envoyer mon avis</button><p class="doux petit btns">Avec votre avis, nous recevons aussi votre métier, le type d'appareil et la version de MABOTIK. Jamais vos ventes ni vos clients.</p></form>
  <h2 class="titre">Mes avis envoyés</h2><div id="mesAvis" class="doux">Chargement…</div>`;
}
const STATUTS = { nouveau: 'Reçu', vu: 'Lu', corrige: 'Traité' };
export async function apresAvis(compte) {
  const z = $('#mesAvis'); let r; try { const l = await N.mesAvis(compte.uid); r = l.length ? h`<section class="carte">${l.map((a) => h`<div class="ligne"><span class="milieu"><b>${'★'.repeat(a.note)}${'☆'.repeat(5 - a.note)}</b><small class="doux petit">${jour(a.date)}</small></span><span class="etat">${STATUTS[a.statut]}</span><button class="rond" data-a="retirerAvis" data-v="${a.id}" aria-label="Retirer cet avis">${i('corbeille')}</button></div>`)}</section>` : h`<p>Aucun pour le moment.</p>`; } catch (e) { r = h`<p>${e.message}</p>`; }
  if (z) z.innerHTML = r;
}
/** La capture est réduite sur l'appareil, et la personne peut noircir ce qu'elle veut cacher AVANT l'envoi. */
export async function choisirCapture(champFichier) {
  const f = champFichier.files[0], z = $('#zoneCapture'); image = null; if (!f) { z.innerHTML = ''; return; }
  let bm; try { bm = await createImageBitmap(f); } catch { z.innerHTML = h`<p class="erreur">Cette image ne s'ouvre pas. Choisissez une autre capture.</p>`; champFichier.value = ''; return; }
  const k = Math.min(1, 900 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.className = 'capture'; c.setAttribute('aria-label', 'Votre capture : passez le doigt pour noircir');
  const x = c.getContext('2d'); const poser = () => x.drawImage(bm, 0, 0, c.width, c.height); poser();
  z.innerHTML = h`<div class="avisBandeau">${i('cadenas')}<p><b>Cachez ce qui est privé.</b> Passez le doigt sur les noms, les numéros et les montants pour les noircir avant l'envoi.</p></div><div id="toile"></div><div class="rangee btns"><button type="button" class="btn second" id="recommencer">Recommencer</button><button type="button" class="btn second" id="retirer">Retirer</button></div><label class="coche btns"><input type="checkbox" name="captureOk"> J'ai vérifié : aucune information privée n'est visible.</label>`;
  $('#toile').append(c); image = c; let avant = null; const pt = (e) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height]; };
  c.addEventListener('pointerdown', (e) => { avant = pt(e); c.setPointerCapture(e.pointerId); trait(avant, avant); }); c.addEventListener('pointermove', (e) => { if (avant) { const p = pt(e); trait(avant, p); avant = p; } }); c.addEventListener('pointerup', () => { avant = null; }); c.addEventListener('pointercancel', () => { avant = null; });
  const trait = (a, b) => { x.strokeStyle = '#121614'; x.lineWidth = 34; x.lineCap = 'round'; x.beginPath(); x.moveTo(...a); x.lineTo(b[0] + 0.1, b[1]); x.stroke(); dessin = true; };
  $('#recommencer').addEventListener('click', poser); $('#retirer').addEventListener('click', () => { image = null; champFichier.value = ''; z.innerHTML = ''; });
}
async function enJpeg(c) {
  for (const q of [0.8, 0.6, 0.4, 0.25]) { const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= 590000) return new Uint8Array(await b.arrayBuffer()); }
  throw new Refus('Cette image est trop lourde. Retirez-la ou choisissez-en une autre.');
}
const appareil = () => (/Android/.test(navigator.userAgent) ? 'Android' : /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone ou iPad' : /Windows/.test(navigator.userAgent) ? 'Windows' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Autre') + (matchMedia('(display-mode: standalone)').matches ? ' · installé' : ' · navigateur') + ` · ${innerWidth}px`;

// ================= Espace administrateur =================
const A = { avis: [], compte: null, testeurs: [], filtre: 'tous', note: '', recherche: '' };
export const admin = (vue = 'resume') => (!B.admin ? h`${haut('Espace administrateur')}${vide('cadenas', 'Page réservée', "Ce compte n'est pas administrateur.")}`
  : h`${haut('Espace administrateur')}<nav class="onglets" aria-label="Voir">${[['resume', 'Résumé'], ['avis', 'Avis'], ['offres', 'Offres'], ['blocages', 'Catalogues'], ['reglages', 'Bêta']].map(([k, t]) => h`<a href="#/admin/${k}" ${k === vue ? h`aria-current="page"` : ''}>${t}</a>`)}</nav><div id="zoneAdmin" class="doux">Chargement…</div>`);
export async function apresAdmin(vue = 'resume') {
  if (!B.admin) return; const z = () => $('#zoneAdmin');
  try {
    if (vue === 'reglages') { await chargerConfig(); if (z()) { z().className = ''; z().innerHTML = reglagesBeta(); } return; }
    if (vue === 'offres') { A.offres = await N.listerOffres(); if (z()) { z().className = ''; z().innerHTML = listeOffres(); } return; }
    if (vue === 'blocages') { A.blocages = await N.listerBlocages(); if (z()) { z().className = ''; z().innerHTML = listeBlocages(); } return; }
    [A.avis, A.compte, A.testeurs] = await Promise.all([N.tousLesAvis(), N.compterTesteurs(), N.listerTesteurs()]);
    if (!z()) return; z().className = ''; z().innerHTML = vue === 'avis' ? listeAvis() : resume();
    document.querySelectorAll('[data-l]').forEach((x) => { x.style.width = x.dataset.l + '%'; });
  } catch (e) { if (z()) z().innerHTML = h`<p class="erreur">${e.message}</p>`; }
}
const moyenne = (l, c) => { const n = l.map((a) => a[c]).filter((x) => x); return n.length ? (n.reduce((t, x) => t + x, 0) / n.length).toFixed(1).replace('.', ',') : '–'; };
const classement = (c) => { const m = {}; for (const a of A.avis) for (const k of a[c] ?? []) m[k] = (m[k] ?? 0) + 1; return Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 6); };
const barres = (l) => (l.length ? h`<section class="carte barres">${l.map(([k, n]) => h`<div><dl class="chiffres"><div><dt>${PARTIES[k] ?? CATEGORIES[k]?.[1] ?? k}</dt><dd>${n}</dd></div></dl><i data-l="${Math.round((n * 100) / l[0][1])}"></i></div>`)}</section>` : h`<p class="doux">Rien pour le moment.</p>`);
const bloc = (n, t, s) => h`<div class="carte"><p class="doux">${t}</p><p class="grand">${n}</p><p class="doux petit">${s}</p></div>`;
function resume() {
  const c = A.compte, nb = (k) => A.avis.filter((a) => a[k]?.trim()).length, m = {}; for (const t of A.testeurs) if (t.metier) m[t.metier] = (m[t.metier] ?? 0) + 1;
  const beta = A.testeurs.filter((t) => t.beta).length;
  return h`<div class="grille">${bloc(c.inscrits, 'Comptes testeurs', `${beta} créés pendant la bêta`)}${bloc(c.actifs7, 'Actifs sur 7 jours', `${c.actifs30} sur 30 jours`)}${bloc(A.avis.length, 'Avis reçus', `${A.avis.filter((a) => a.statut === 'nouveau').length} à lire`)}${bloc(moyenne(A.avis, 'note'), 'Note moyenne sur 5', `Facilité : ${moyenne(A.avis, 'facilite')}`)}${bloc(nb('bugs'), 'Problèmes signalés', `${A.avis.filter((a) => a.bugs?.trim() && a.statut !== 'corrige').length} pas encore traités`)}${bloc(nb('souhaits') + nb('ameliorations'), 'Suggestions', 'Améliorations et souhaits')}</div>
  <h2 class="titre">Ce qui plaît le plus</h2>${barres(classement('apprecie'))}<h2 class="titre">Difficultés les plus fréquentes</h2>${barres(classement('difficile'))}<h2 class="titre">Métiers des testeurs</h2>${barres(Object.entries(m).sort((x, y) => y[1] - x[1]))}
  <p class="doux petit">« Actif » = a ouvert MABOTIK web au moins une fois dans la période. Vous ne voyez jamais les ventes, les clients ni l'email des testeurs.${A.avis.length >= 500 ? ' Calcul sur les 500 derniers avis.' : ''}</p>`;
}
const FILTRES = { tous: 'Tous', nouveau: 'À lire', bugs: 'Problèmes', idees: 'Suggestions', corrige: 'Traités' };
function listeAvis() {
  const l = A.avis.filter((a) => (A.filtre === 'tous' || (A.filtre === 'bugs' ? a.bugs?.trim() : A.filtre === 'idees' ? a.souhaits?.trim() || a.ameliorations?.trim() : a.statut === A.filtre)) && (!A.note || a.note === +A.note));
  return h`<div class="puces defile">${Object.entries(FILTRES).map(([k, t]) => h`<button class="puce" data-a="filtreAvis" data-v="${k}" aria-pressed="${A.filtre === k ? 'true' : 'false'}">${t}</button>`)}</div><label class="champ">Note<select data-note>${['', 5, 4, 3, 2, 1].map((n) => h`<option value="${n}" ${String(A.note) === String(n) ? h`selected` : ''}>${n ? n + ' sur 5' : 'Toutes les notes'}</option>`)}</select></label>
  ${l.length ? h`<section class="carte">${l.map((a) => h`<button class="ligne" data-a="voirAvis" data-v="${a.id}"><span class="pastille">${a.note}</span><span class="milieu"><b>${(a.bugs || a.difficultes || a.ameliorations || a.souhaits || 'Sans commentaire').slice(0, 90)}</b><small class="doux petit">${jour(a.date)} · ${CATEGORIES[a.metier]?.[0] ?? 'Métier non dit'}${a.capture ? ' · capture' : ''}</small></span><span class="etat ${a.statut === 'nouveau' ? 'or' : ''}">${a.statut === 'nouveau' ? 'À lire' : STATUTS[a.statut]}</span></button>`)}</section><button class="btn second" data-a="exporterAvis">Télécharger ces avis (Excel)</button>` : vide('avis', 'Aucun avis ici', 'Changez le filtre, ou attendez les premiers testeurs.')}`;
}
// 0.76 : offres payées à la main (Airtel Money, Moov Money, MyNITA, Amana Ta). MABOTIK n'est relié à aucun de ces services.
export const OFFRES = { pro: ['Pro', 2000], max: ['Max', 5000] };
const MOYENS = ['Airtel Money', 'Moov Money', 'MyNITA', 'Amana Ta'], IDENTIFIANT = /^[A-Za-z0-9]{20,40}$/;
function listeOffres() {
  const n = Date.now(), l = A.offres.filter((o) => o.plan !== 'free');
  return h`<form data-f="offre"><section class="carte">${champ('uid', 'Identifiant boutique', { required: true, maxlength: 40, autocomplete: 'off', aide: '(reçu sur WhatsApp)' })}<div class="rangee"><label class="champ">Offre<select name="plan">${Object.entries(OFFRES).map(([k, [t, p]]) => h`<option value="${k}">${t} (${p} F par mois)</option>`)}</select></label><label class="champ">Durée<select name="mois">${[1, 3, 6, 12].map((m) => h`<option value="${m}">${m} mois</option>`)}</select></label></div><label class="champ">Payé avec<select name="moyen">${MOYENS.map((m) => h`<option>${m}</option>`)}</select></label>${coche('recu', "J'ai vérifié que l'argent est bien arrivé", false)}</section><p class="erreur" role="alert"></p><button class="btn">Ouvrir l'offre</button></form>
  <h2 class="titre">Offres ouvertes</h2>${l.length ? h`<section class="carte">${l.map((o) => h`<div class="ligne"><span class="milieu"><b>${OFFRES[o.plan]?.[0] ?? o.plan} · ${o.subscription_end_date > n ? "jusqu'au" : 'finie le'} ${jour(o.subscription_end_date)}</b><small class="doux petit">${o.uid} · ${o.moyen ?? ''}</small></span><button class="texteBtn" data-a="arreterOffre" data-v="${o.uid}">Arrêter</button></div>`)}</section>` : vide('cadenas', 'Aucune offre ouverte', 'Les offres que vous ouvrez apparaissent ici.')}`;
}
const listeBlocages = () => h`<form data-f="blocage"><section class="carte">${champ('lien', 'Lien du catalogue', { required: true, maxlength: 200, autocomplete: 'off' })}<p class="doux petit">Le catalogue disparaît du web, et ce compte ne peut plus en publier. Ses données ne sont pas touchées.</p></section><p class="erreur" role="alert"></p><button class="btn danger">Bloquer ce catalogue</button></form>
  <h2 class="titre">Catalogues bloqués</h2>${A.blocages.length ? h`<section class="carte">${A.blocages.map((b) => h`<div class="ligne"><span class="milieu"><b>${b.lien}</b><small class="doux petit">${jour(b.date)}</small></span><button class="texteBtn" data-a="debloquer" data-v="${b.uid}">Débloquer</button></div>`)}</section>` : h`<p class="doux">Aucun.</p>`}`;
const isoJour = (ms) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : '');
const coche = (nom, titre, on) => h`<label class="coche"><input type="checkbox" name="${nom}" ${on ? h`checked` : ''}> ${titre}</label>`;
const reglagesBeta = () => h`<form data-f="beta"><section class="carte">${coche('actif', 'Mode bêta activé (le bandeau « version de test » est affiché)', B.config.actif)}${coche('inscriptions', 'Inscriptions ouvertes (de nouvelles personnes peuvent créer un compte)', B.config.inscriptions)}<div class="rangee">${champ('debut', 'Début', { type: 'date', valeur: isoJour(B.config.debut) })}${champ('fin', 'Fin', { type: 'date', valeur: isoJour(B.config.fin), aide: '(vide = sans fin)' })}</div><p class="doux petit">Après la date de fin, les nouvelles inscriptions se ferment. Les comptes déjà créés gardent toutes leurs données et leur accès.</p></section>
  <h2 class="titre">Fonctions ouvertes aux testeurs</h2><section class="carte">${Object.entries(FONCTIONS).map(([k, t]) => coche('f_' + k, t, B.config.fonctions?.[k] !== false))}</section><p class="erreur" role="alert"></p><button class="btn">Enregistrer</button></form>`;

// ================= Gestes et formulaires =================
export const gestes = {
  cocher(e) { e.setAttribute('aria-pressed', e.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); },
  async retirerAvis(e) { if (!(await confirmer('Retirer cet avis ?', 'Il sera effacé pour toujours, avec sa capture.', 'Retirer'))) return; await N.retirerAvis(e.dataset.v); redessiner(); toast('Avis retiré'); },
  filtreAvis(e) { A.filtre = e.dataset.v; $('#zoneAdmin').innerHTML = listeAvis(); },
  async voirAvis(e) {
    const a = A.avis.find((x) => x.id === e.dataset.v), T = [['bugs', 'Ne marche pas'], ['difficultes', 'Blocage'], ['ameliorations', 'À améliorer'], ['souhaits', 'Souhait']], noms = (l) => (l ?? []).map((k) => PARTIES[k] ?? k).join(', ');
    const d = feuille(`Avis : ${a.note} sur 5`, h`<p class="doux">${jour(a.date)} · ${CATEGORIES[a.metier]?.[1] ?? ''} · ${a.appareil} · ${a.version}${a.facilite ? ` · facilité ${a.facilite}/5` : ''}</p>${a.apprecie?.length ? h`<h3 class="titre">Aime</h3><p>${noms(a.apprecie)}</p>` : ''}${a.difficile?.length ? h`<h3 class="titre">Difficile</h3><p>${noms(a.difficile)}</p>` : ''}${T.map(([k, t]) => (a[k]?.trim() ? h`<h3 class="titre">${t}</h3><p>${a[k]}</p>` : ''))}${a.contact ? h`<h3 class="titre">Contact</h3><p>${a.contact}</p>` : ''}<div id="imageAvis" class="btns"></div><div class="rangee btns"><button class="btn second" data-a="statutAvis" data-v="${a.id}" data-e="vu">Marquer lu</button><button class="btn" data-a="statutAvis" data-v="${a.id}" data-e="corrige">Traité</button></div>`);
    if (a.capture) try { const b = await N.lireCapture(a.id); if (b) { const im = new Image(); im.alt = 'Capture envoyée'; im.src = URL.createObjectURL(b); im.className = 'capture'; $('#imageAvis', d)?.append(im); } } catch (x) { $('#imageAvis', d).textContent = x.message; }
  },
  async statutAvis(e) { await N.changerAvis(e.dataset.v, e.dataset.e); A.avis.find((x) => x.id === e.dataset.v).statut = e.dataset.e; fermerFeuilles(); $('#zoneAdmin').innerHTML = listeAvis(); },
  async arreterOffre(e) { if (!(await confirmer('Arrêter cette offre ?', 'Le compte revient à Gratuit. Ses données restent.', 'Arrêter'))) return; await N.arreterOffre(e.dataset.v); await apresAdmin('offres'); toast('Offre arrêtée'); },
  async debloquer(e) { if (!(await confirmer('Débloquer ce catalogue ?', 'Le compte pourra de nouveau publier.', 'Débloquer'))) return; await N.debloquer(e.dataset.v); await apresAdmin('blocages'); toast('Compte débloqué'); },
  exporterAvis() {
    const C = ['date', 'note', 'facilite', 'metier', 'apprecie', 'difficile', 'bugs', 'difficultes', 'ameliorations', 'souhaits', 'contact', 'appareil', 'version', 'statut'];
    // Une cellule qui commence par = + - @ ne doit jamais devenir une formule dans Excel
    const cel = (v) => { let t = Array.isArray(v) ? v.map((k) => PARTIES[k] ?? k).join(', ') : String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    telecharger('avis-mabotik.csv', '\ufeff' + [C.join(';'), ...A.avis.map((a) => C.map((c) => cel(c === 'date' ? jour(a.date) : a[c])).join(';'))].join('\r\n'), 'text/csv');
  },
};
export function telecharger(nom, texte, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
export const formulaires = {
  async offre(v) {
    const uid = (v.uid ?? '').trim(), o = OFFRES[v.plan], mois = +v.mois;
    if (!IDENTIFIANT.test(uid)) throw new Refus("Cet identifiant n'est pas complet. Copiez-le depuis le message WhatsApp.");
    if (!v.recu) throw new Refus("Vérifiez d'abord que l'argent est arrivé, puis cochez la case.");
    if (!(await confirmer(`Ouvrir ${o[0]} pour ${mois} mois ?`, `${o[1] * mois} F payés avec ${v.moyen}.`, 'Ouvrir', false))) return;
    const fin = await N.ouvrirOffre(uid, v.plan, mois, o[1] * mois, v.moyen, A.offres.find((x) => x.uid === uid)?.subscription_end_date ?? 0);
    await apresAdmin('offres'); toast(`${o[0]} ouvert jusqu'au ${jour(fin)}`);
  },
  async blocage(v) {
    const t = (v.lien ?? '').trim().toLowerCase(), lien = /[?&]c=([a-z0-9-]+)/.exec(t)?.[1] ?? t;
    if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(lien)) throw new Refus("Ce lien n'est pas correct.");
    if (!(await confirmer(`Bloquer « ${lien} » ?`, "Ses visiteurs ne le verront plus.", 'Bloquer'))) return;
    await N.bloquerCatalogue(lien); await apresAdmin('blocages'); toast('Catalogue bloqué');
  },
  async avis(v, fo, compte) {
    if (!v.note) throw new Refus('Touchez une étoile pour donner votre note.');
    if (image && !v.captureOk) throw new Refus("Vérifiez votre capture, puis cochez la case : aucune information privée ne doit être visible.");
    const coches = (n) => [...fo.querySelectorAll(`[data-nom=${n}][aria-pressed=true]`)].map((x) => x.dataset.v), t = (k) => (v[k] ?? '').trim();
    await N.envoyerAvis(compte.uid, { note: +v.note, facilite: v.facilite ? +v.facilite : null, apprecie: coches('apprecie'), difficile: coches('difficile'), bugs: t('bugs'), difficultes: t('difficultes'), ameliorations: t('ameliorations'), souhaits: t('souhaits'), contact: t('contact'), page: B.page, version: VERSION_WEB, metier: metier(), appareil: appareil().slice(0, 60) }, image ? await enJpeg(image) : null);
    redessiner(); scrollTo(0, 0); toast('Merci ! Votre avis est bien arrivé.');
  },
  async beta(v) {
    const d = (t, fin) => (t ? new Date(t + (fin ? 'T23:59:59' : 'T00:00:00')).getTime() : null), c = { actif: !!v.actif, inscriptions: !!v.inscriptions, debut: d(v.debut), fin: d(v.fin, true), fonctions: Object.fromEntries(Object.keys(FONCTIONS).map((k) => [k, !!v['f_' + k]])) };
    if (c.debut && c.fin && c.fin < c.debut) throw new Refus('La fin est avant le début.');
    await N.ecrireBeta(c); B.config = c; redessiner(); toast('Réglages de la bêta enregistrés');
  },
};
export function changement(el) {
  if (el.matches('[data-capture]')) choisirCapture(el);
  if (el.matches('[data-note]')) { A.note = el.value; $('#zoneAdmin').innerHTML = listeAvis(); }
  const g = el.closest('[data-etoiles]'); if (g) g.querySelectorAll('label').forEach((l, n) => l.classList.toggle('plein', n < +el.value));
}

// Petits outils d'écran. Tout texte venant d'une personne est échappé : jamais de code exécuté depuis un nom ou une note.
class Brut { constructor(t) { this.t = t; } toString() { return this.t; } }
export const brut = (t) => new Brut(t);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const val = (v) => (v == null || v === false || v === true ? '' : v instanceof Brut ? v.t : Array.isArray(v) ? v.map(val).join('') : esc(v));
export const h = (s, ...v) => new Brut(s.reduce((t, x, i) => t + val(v[i - 1]) + x));

const D = {
  menu: 'M4 6h16M4 12h16M4 18h16', maison: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', vendre: 'M4 13h16v7H4zM7 13V8h10v5M9 8V4h6v4M8 16.5h.01M12 16.5h.01M16 16.5h.01', commandes: 'M4 4h16v16H4zM9 8v7M12.5 8v4M16 8v8',
  sac: 'M5 8h14l1 12H4zM9 10V7a3 3 0 0 1 6 0v3', gens: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.200.8 3.500 2.700 3.500 5.500', argent: 'M4 7h15v13H4zM4 7l11-3v3M19 11v5h-5a2.500 2.500 0 0 1 0-5z',
  barres: 'M5 20V11M12 20V4M19 20v-6', recu: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', regler: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', aide: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .800-1 1.700M12 17h.01',
  retour: 'M20 12H4M10 6l-6 6 6 6', suite: 'm9 5 7 7-7 7', plus: 'M12 5v14M5 12h14', moins: 'M5 12h14', croix: 'M6 6l12 12M18 6 6 18', ok: 'm5 12.500 4.500 4.500L19 7.500', chercher: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
  oeil: 'M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', oeilFerme: 'M3 3l18 18M10 5.200A10 10 0 0 1 12 5c6.500 0 10 7 10 7a17 17 0 0 1-3 3.800M6.500 6.500A17 17 0 0 0 2 12s3.500 7 10 7a10 10 0 0 0 4.500-1.100',
  sortie: 'M7 17 17 7M9 7h8v8', entree: 'M17 7 7 17M15 17H7V9', nuage: 'M7 18a4.500 4.500 0 0 1-.500-9A6 6 0 0 1 18 10a4 4 0 0 1 0 8z', nuageNon: 'M4 4l16 16M7 18a4.500 4.500 0 0 1-.500-9M10 5.300A6 6 0 0 1 18 10a4 4 0 0 1 2.500 6.800M14 18H7',
  avis: 'M4 5h16v11H9l-5 4zM8.500 9.500h7M8.500 12.500h4', telephone: 'M7 3h10v18H7zM11 18h2', wa: 'M4 20l1.200-4A8 8 0 1 1 8.500 19zM9 9c0 3.500 2.500 6 6 6l.800-1.800-2-1-.800.800c-1-.400-1.700-1.100-2-2l.800-.800-1-2z', cadenas: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', corbeille: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', crayon: 'M4 20l1-4L16 5l3 3L8 19z',
  partager: 'M12 15V4M8 7.500 12 4l4 3.500M5 12v8h14v-8', tableau: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', installer: 'M12 4v11M8 11.500l4 4 4-4M5 20h14', etoile: 'm12 3.500 2.600 5.500 6 .800-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6L3.400 9.800l6-.800z',
};
export const i = (n) => brut(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${D[n] ?? D.aide}"/></svg>`);
export const $ = (s, r = document) => r.querySelector(s);

/** Haut de page : ☰ ou retour, titre, actions à droite. */
export const haut = (titre, { retour, actions } = {}) => h`<header class="haut">${retour ? h`<a class="rond" href="${retour}" aria-label="Retour">${i('retour')}</a>` : h`<button class="rond btnMenu" data-a="menu" aria-label="Ouvrir le menu">${i('menu')}</button>`}<h1 tabindex="-1">${titre}</h1>${actions}</header>`;
export const vide = (icone, titre, texte) => h`<div class="vide">${i(icone)}<b>${titre}</b>${texte}</div>`;
export const champ = (nom, titre, { valeur = '', type = 'text', aide, ...a } = {}) => h`<label class="champ">${titre} ${aide && h`<small>${aide}</small>`}<input name="${nom}" type="${type}" value="${valeur ?? ''}" ${brut(Object.entries(a).map(([k, v]) => (v === true ? k : v === false || v == null ? '' : `${k}="${esc(v)}"`)).join(' '))}></label>`;
export const zone = (nom, titre, { valeur = '', aide, max = 500 } = {}) => h`<label class="champ">${titre} ${aide && h`<small>${aide}</small>`}<textarea name="${nom}" maxlength="${max}">${valeur}</textarea></label>`;
export const choix = (nom, titre, options, valeur) => h`<label class="champ">${titre}<select name="${nom}">${options.map(([v, t]) => h`<option value="${v}" ${v == valeur ? brut('selected') : ''}>${t}</option>`)}</select></label>`;
export const montantChamp = (nom, titre, o = {}) => champ(nom, titre, { inputmode: 'numeric', autocomplete: 'off', maxlength: 14, ...o });

export function toast(texte, action, libelle = 'Annuler') {
  $('#toast')?.remove(); const t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = h`<span>${texte}</span>${action && h`<button>${libelle}</button>`}`;
  document.body.append(t); const fin = setTimeout(() => t.remove(), action ? 7000 : 3500);
  $('button', t)?.addEventListener('click', () => { clearTimeout(fin); t.remove(); action(); });
}
/** Feuille qui monte du bas (téléphone) ou fenêtre au centre (ordinateur). */
export function feuille(titre, contenu) {
  const d = document.createElement('dialog'); d.innerHTML = h`<div class="dedans"><div class="tete"><h2>${titre}</h2><button class="rond" data-a="fermer" aria-label="Fermer">${i('croix')}</button></div>${contenu}</div>`;
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d); d.showModal(); return d;
}
export const fermerFeuilles = () => document.querySelectorAll('dialog').forEach((d) => d.close());
export const confirmer = (titre, texte, oui, danger = true) => new Promise((r) => {
  const d = feuille(titre, h`<p class="doux">${texte}</p><div class="btns"><button class="btn ${danger ? 'danger' : ''}" id="oui">${oui}</button><button class="btn second" data-a="fermer">Non, revenir</button></div>`);
  let rep = false; $('#oui', d).addEventListener('click', () => { rep = true; d.close(); }); d.addEventListener('close', () => r(rep));
});
export const demanderMotDePasse = (texte) => new Promise((r) => {
  const d = feuille('Mot de passe', h`<p class="doux">${texte}</p><form id="mdpF">${champ('mdp', 'Mot de passe', { type: 'password', autocomplete: 'off', required: true })}<button class="btn">Continuer</button></form>`);
  let v = null; $('#mdpF', d).addEventListener('submit', (e) => { e.preventDefault(); v = new FormData(e.target).get('mdp'); d.close(); }); d.addEventListener('close', () => r(v));
});

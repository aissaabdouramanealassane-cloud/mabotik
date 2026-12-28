// Les données vivent d'abord sur l'appareil (IndexedDB), puis partent en ligne. Sans réseau, on continue ; rien n'est perdu.
import * as N from './nuage.js';
import { encoder, decoder, chiffrer, fusionner, donneesVides, MotDePasseNecessaire } from './format.js';
import { choisirPays } from './calculs.js';
import { VERSION_WEB } from './config.js';

// ---------- Petite mémoire de l'appareil ----------
let base;
const ouvrir = () => (base ??= new Promise((oui, non) => {
  const r = indexedDB.open('mabotik', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('espaces'); r.onsuccess = () => oui(r.result); r.onerror = () => non(r.error);
}));
async function idb(mode, f) { const t = (await ouvrir()).transaction('espaces', mode); return new Promise((oui, non) => { const r = f(t.objectStore('espaces')); t.oncomplete = () => oui(r.result); t.onerror = t.onabort = () => non(t.error); }); }

// 0.76 : le mot de passe des sauvegardes n'est plus écrit en clair dans le navigateur. La clé est créée ici et ne peut pas être copiée hors du navigateur.
async function cleAppareil() {
  const k = await idb('readonly', (s) => s.get('_cle')); if (k) return k;
  const n = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await idb('readwrite', (s) => s.put(n, '_cle')); return n;
}
async function cacherMdp(mdp) { if (!mdp) return null; const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, c: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cleAppareil(), new TextEncoder().encode(mdp)) }; }
async function lireMdp(m) { if (!m) return null; if (typeof m === 'string') return m; try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: m.iv }, await cleAppareil(), m.c)); } catch { return null; } }

const DELAI = 15000;
/** état : 'ok' tout est en ligne · 'attente' à envoyer · 'envoi' · 'hors' pas de réseau · 'erreur' */
export const S = { uid: null, donnees: null, commun: null, rev: 0, sale: false, mdp: null, vuTelephone: 0, etat: 'ok', message: '', envoyeLe: 0, telephone: null, avant: null, version: 0 };
let ecoute = () => {}, minuteur, envoiEnCours = null, fileLocale = Promise.resolve();
export const surChangement = (f) => { ecoute = f; };
const dire = (etat, message = '') => { S.etat = etat; S.message = message; ecoute(); };
const garder = () => { const { uid, donnees, commun, rev, sale, mdp, vuTelephone, envoyeLe, avant } = S; const v = structuredClone({ donnees, commun, rev, sale, mdp, vuTelephone, envoyeLe, avant }); fileLocale = fileLocale.catch(() => {}).then(async () => { v.mdp = await cacherMdp(v.mdp); return idb('readwrite', (s) => s.put(v, uid)); }); return fileLocale; };
const aDesDonnees = (d) => ['clientes', 'commandes', 'articles', 'depenses', 'financements'].some((k) => d[k]?.length);

/**
 * Après la connexion. [demanderMdp](message) → mot de passe des sauvegardes (copie protégée), ou null si la personne renonce.
 * Renvoie vrai si un espace existe déjà (sinon : première inscription).
 */
export async function ouvrirEspace(uid, demanderMdp) {
  Object.assign(S, { uid, donnees: null, commun: null, rev: 0, sale: false, mdp: null, vuTelephone: 0, envoyeLe: 0, telephone: null, avant: null });
  const local = await idb('readonly', (s) => s.get(uid)).catch(() => null);
  if (local?.donnees) { const enClair = typeof local.mdp === 'string'; Object.assign(S, local, { mdp: await lireMdp(local.mdp) }); choisirPays(S.donnees.reglages?.pays); if (enClair) await garder().catch(() => {}); }
  try { await rafraichir(demanderMdp); } catch (e) {
    if (e instanceof MotDePasseNecessaire || !S.donnees) throw e;
    dire(S.sale ? 'hors' : 'ok', e.message);
  }
  if (!S.donnees?.profil) return false;
  choisirPays(S.donnees.reglages?.pays); return true;
}
async function lire(uid, meta, demanderMdp) {
  const texte = await N.lireCopie(uid, meta); let message = 'Vos sauvegardes sont protégées par un mot de passe. Écrivez-le pour ouvrir vos données.', mdp = S.mdp;
  for (;;) {
    try { const r = await decoder(texte, mdp); S.mdp = meta.protegee ? mdp : null; return r.donnees; } catch (e) {
      if (!(e instanceof MotDePasseNecessaire) || !demanderMdp) throw e;
      if (mdp) message = e.message;
      mdp = await demanderMdp(message); if (!mdp) throw e;
    }
  }
}
/** Relit ce qui est en ligne : autre appareil web (réuni tout seul) et copie du téléphone (la personne choisit). */
export async function rafraichir(demanderMdp) {
  const uid = S.uid, metas = await N.lister(uid);
  if (uid !== S.uid) return;
  const web = metas.find((m) => m.id === N.COPIE_WEB), tel = metas.filter((m) => m.id !== N.COPIE_WEB && !m.sansDonnees)[0] ?? metas.find((m) => m.id !== N.COPIE_WEB);
  if (!S.donnees) {
    const depart = web ?? tel; if (!depart) return;
    S.donnees = await lire(uid, depart, demanderMdp);
    if (depart === web) { S.commun = structuredClone(S.donnees); S.rev = web.date; S.envoyeLe = web.date; S.vuTelephone = tel && tel.date < web.date ? tel.date : 0; } else { S.commun = structuredClone(S.donnees); S.vuTelephone = tel.date; S.sale = true; }
    await garder();
  } else if (web && web.date !== S.rev) await reunir(web, demanderMdp);
  S.telephone = tel && !tel.sansDonnees && tel.date > S.vuTelephone ? tel : null;
  if (S.sale) programmer(500); else dire('ok');
}
async function reunir(web, demanderMdp) {
  const autre = await lire(S.uid, web, demanderMdp);
  S.donnees = S.sale && S.commun ? fusionner(S.commun, S.donnees, autre) : S.sale ? S.donnees : structuredClone(autre);
  S.commun = autre; S.rev = web.date; S.version++; choisirPays(S.donnees.reglages?.pays);
  await garder(); ecoute();
}
/** La personne ouvre la copie de son téléphone : ce qui était sur le web est mis de côté et peut être remis. */
export async function prendreTelephone(demanderMdp) {
  const t = S.telephone, d = await lire(S.uid, t, demanderMdp);
  S.avant = { date: Date.now(), donnees: S.donnees }; S.donnees = d; S.vuTelephone = t.date; S.telephone = null; S.sale = true; S.version++; choisirPays(d.reglages?.pays);
  await garder(); programmer(0);
}
export async function garderWeb() { S.vuTelephone = S.telephone?.date ?? S.vuTelephone; S.telephone = null; await garder(); ecoute(); }
export async function remettreAvant() { const a = S.avant; if (!a) return; S.avant = { date: Date.now(), donnees: S.donnees }; S.donnees = a.donnees; S.sale = true; S.version++; await garder(); programmer(0); }
export async function remplacer(donnees) { S.avant = { date: Date.now(), donnees: S.donnees }; S.donnees = donnees; S.sale = true; S.version++; choisirPays(donnees.reglages?.pays); await garder(); programmer(0); }

/** Une action change les données : tout ou rien, puis enregistré sur l'appareil AVANT de dire « c'est noté ». */
export async function agir(f) {
  const d = structuredClone(S.donnees ?? donneesVides()), r = f(d), ancien = S.donnees, etaitSale = S.sale;
  S.donnees = d; S.sale = true; S.version++;
  try { await garder(); } catch { S.donnees = ancien; S.sale = etaitSale; throw new Error("Cet appareil n'a plus de place : rien n'a été enregistré. Libérez de la place, puis recommencez."); }
  dire(navigator.onLine === false ? 'hors' : 'attente'); programmer(DELAI);
  return r;
}
function programmer(ms) { clearTimeout(minuteur); minuteur = setTimeout(() => envoyer().catch(() => {}), ms); }
export function envoyer() {
  clearTimeout(minuteur);
  return (envoiEnCours ??= envoi().finally(() => { envoiEnCours = null; }));
}
async function envoi() {
  if (!S.uid || !S.sale || !S.donnees) return;
  const uid = S.uid; dire('envoi');
  try {
    for (let essai = 0; essai < 4; essai++) {
      const photo = S.donnees, v = S.version; let texte = await encoder(photo); if (S.mdp) texte = await chiffrer(texte, S.mdp);
      try {
        const date = await N.ecrireCopieWeb(uid, texte, { attendue: S.rev, version: VERSION_WEB, protegee: !!S.mdp, sansDonnees: !aDesDonnees(photo) });
        if (uid !== S.uid) return;
        S.rev = date; S.commun = structuredClone(photo); S.envoyeLe = date; S.sale = S.version !== v; await garder();
        if (S.sale) { dire('attente'); programmer(DELAI); } else dire('ok');
        return;
      } catch (e) {
        if (!(e instanceof N.Conflit)) throw e;
        const web = (await N.lister(uid)).find((m) => m.id === N.COPIE_WEB); if (web) await reunir(web);
      }
    }
    throw new Error('Un autre appareil enregistre en même temps. Nouvel essai bientôt.');
  } catch (e) {
    if (uid !== S.uid) return;
    dire(e instanceof N.ErreurReseau ? 'hors' : 'erreur', e.message);
    programmer(e.code === 'resource-exhausted' ? 3600e3 : 60e3); throw e;
  }
}
/** Se déconnecter efface les données de CET appareil (téléphone prêté, cybercafé). Elles restent en ligne. */
export async function fermerEspace() {
  clearTimeout(minuteur); const uid = S.uid; await fileLocale.catch(() => {}); S.uid = null; S.donnees = null;
  if (uid) await idb('readwrite', (s) => s.delete(uid));
}
addEventListener('online', () => { if (S.sale) programmer(500); });
addEventListener('offline', () => { if (S.sale) dire('hors'); });
document.addEventListener('visibilitychange', () => {
  if (!S.uid) return;
  if (document.visibilityState === 'hidden') { if (S.sale) envoyer().catch(() => {}); } else rafraichir().then(ecoute).catch(() => {});
});

// Format de sauvegarde MABOTIK (version 8), lu et écrit exactement comme l'application Android.
// Tout ce que la version web ne montre pas (adashe, fournisseurs, réglages…) est gardé tel quel.
export const VERSION = 8;
const enOctets = (t) => new TextEncoder().encode(t);
const enTexte = (o) => new TextDecoder().decode(o);
export async function sha256(o) {
  const h = await crypto.subtle.digest('SHA-256', typeof o === 'string' ? enOctets(o) : o);
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const flux = async (o, t) => new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(t)).arrayBuffer());
export const gzip = (o) => flux(o, new CompressionStream('gzip'));
export const gunzip = (o) => flux(o, new DecompressionStream('gzip'));
const b64 = (o) => { let s = ''; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(s); };
const deb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

export class ErreurFormat extends Error {}
export class MotDePasseNecessaire extends ErreurFormat {}

/** Données d'un nouvel espace : toutes les listes que l'application Android attend. */
export function donneesVides() {
  return {
    clientes: [], commandes: [], lignes: [], paiements: [], profil: null, activites: [], articles: [], depenses: [], categoriesPerso: [], financements: [], mouvementsStock: [],
    champsClients: [], champsOperations: [], echeances: [], argentPerso: [], reglages: {},
    fournisseurs: { fournisseurs: [], achats: [], lignes: [], paiements: [], journal: [] },
  };
}
/** Mêmes contrôles de liens que l'application : une copie incohérente est refusée, jamais « réparée ». */
export function verifier(d) {
  const ids = (l) => new Set(l.map((x) => x.id));
  const ok = (c, m) => { if (!c) throw new ErreurFormat('Données incohérentes : ' + m); };
  const cl = ids(d.clientes), co = ids(d.commandes), ac = ids(d.activites), ar = ids(d.articles), dp = ids(d.depenses), fi = d.financements ?? [];
  ok(d.commandes.every((c) => cl.has(c.clienteId) && (c.activiteId == null || ac.has(c.activiteId)) && (c.acompteConserve ?? 0) >= 0), 'commandes');
  ok(d.lignes.every((l) => co.has(l.commandeId) && Number.isSafeInteger(l.prixUnitaire) && (l.quantiteMillieme == null || l.quantiteMillieme > 0)), 'lignes');
  ok(d.paiements.every((p) => co.has(p.commandeId) && Number.isSafeInteger(p.montant)), 'paiements');
  ok(d.articles.every((a) => ac.has(a.activiteId)), 'produits');
  ok(d.depenses.every((x) => x.montant > 0 && (x.activiteId == null || ac.has(x.activiteId))), 'dépenses');
  const prets = new Set(fi.filter((f) => f.type === 'PRET').map((f) => f.id));
  ok(fi.every((f) => f.montant > 0 && (f.type !== 'REMBOURSEMENT_PRET' || prets.has(f.pretId))), 'entrées d’argent');
  ok((d.mouvementsStock ?? []).every((m) => ar.has(m.articleId)), 'stock');
  ok((d.fournisseurs?.paiements ?? []).every((p) => dp.has(p.depenseId)), 'fournisseurs');
  for (const k of ['clientes', 'commandes', 'lignes', 'paiements', 'activites', 'articles', 'depenses']) ok(ids(d[k]).size === d[k].length, 'numéros en double (' + k + ')');
  return d;
}
export async function encoder(donnees, maintenant = Date.now()) {
  const texte = JSON.stringify(verifier(donnees));
  return JSON.stringify({ format: 'MABOTIK', version: VERSION, creeLe: maintenant, donnees: texte, sha256: await sha256(texte) });
}
export async function decoder(texte, motDePasse) {
  let r; try { r = JSON.parse(texte); } catch { r = null; }
  if (r?.format !== 'MABOTIK') throw new ErreurFormat("Ce fichier n'est pas une sauvegarde MABOTIK.");
  if (r.chiffre) {
    if (!motDePasse) throw new MotDePasseNecessaire('Cette copie est protégée par un mot de passe.');
    return decoder(await dechiffrer(r, motDePasse));
  }
  if (r.compression) return decoder(enTexte(await gunzip(deb64(r.contenu))));
  if (!(r.version >= 1) || r.version > VERSION) throw new ErreurFormat('Cette copie vient d’une version plus récente de MABOTIK.');
  if (r.version < 7) throw new ErreurFormat('Cette copie est trop ancienne pour la version web. Ouvrez-la dans l’application Android, puis sauvegardez à nouveau.');
  if ((await sha256(r.donnees)) !== r.sha256) throw new ErreurFormat('Cette copie est abîmée. Rien n’a été changé.');
  const d = JSON.parse(r.donnees), v = donneesVides();
  for (const k of Object.keys(v)) if (d[k] == null && k !== 'profil') d[k] = v[k];
  for (const k of Object.keys(v.fournisseurs)) d.fournisseurs[k] ??= [];
  return { creeLe: r.creeLe, donnees: verifier(d) };
}

// Protection facultative par mot de passe : PBKDF2-SHA256 + AES-256-GCM, comme l'application
const AAD = enOctets('MABOTIK');
async function cle(mdp, sel, iterations) {
  const m = await crypto.subtle.importKey('raw', enOctets(mdp), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function dechiffrer(r, mdp) {
  if (!['PBKDF2WithHmacSHA256', 'PBKDF2WithHmacSHA256+gzip'].includes(r.kdf) || !(r.iterations >= 1000 && r.iterations <= 1e7)) throw new ErreurFormat('Cette copie vient d’une version plus récente de MABOTIK.');
  let clair;
  try {
    clair = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(r.iv), additionalData: AAD }, await cle(mdp, deb64(r.sel), r.iterations), deb64(r.contenu)));
  } catch { throw new MotDePasseNecessaire('Le mot de passe ne correspond pas. Vérifiez les majuscules et réessayez.'); }
  return enTexte(r.compression === 'gzip' ? await gunzip(clair) : clair);
}
export async function chiffrer(texte, mdp, maintenant = Date.now()) {
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iterations = 120000;
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, await cle(mdp, sel, iterations), await gzip(enOctets(texte))));
  return JSON.stringify({ format: 'MABOTIK', version: 10, chiffre: true, compression: 'gzip', creeLe: maintenant, kdf: 'PBKDF2WithHmacSHA256+gzip', iterations, sel: b64(sel), iv: b64(iv), contenu: b64(c) });
}

// ---------- Copie en ligne : compression, empreinte, morceaux (mêmes champs que l'application) ----------
export const TAILLE_MORCEAU = 700 * 1024;
export async function preparerCopie(texte, infos) {
  const clair = enOctets(texte), envoi = await gzip(clair), morceaux = [];
  for (let i = 0; i < envoi.length; i += TAILLE_MORCEAU) morceaux.push(envoi.slice(i, i + TAILLE_MORCEAU));
  return { morceaux, meta: { ...infos, versionFormat: VERSION, nbMorceaux: morceaux.length, taille: clair.length, sha256: await sha256(clair), complete: true, compression: 'gzip', tailleEnvoyee: envoi.length } };
}
export async function ouvrirCopie(meta, morceaux) {
  const tout = new Uint8Array(await new Blob(morceaux).arrayBuffer());
  const clair = meta.compression === 'gzip' ? await gunzip(tout) : tout;
  if (clair.length !== meta.taille || (await sha256(clair)) !== meta.sha256) throw new ErreurFormat('Cette copie en ligne est abîmée. Rien n’a été changé.');
  return enTexte(clair);
}

// ---------- Fusion : deux appareils web ont travaillé en même temps ----------
const LISTES = [
  ['clientes', []], ['activites', []], ['categoriesPerso', []], ['articles', [['activiteId', 'activites']]],
  ['commandes', [['clienteId', 'clientes'], ['activiteId', 'activites']]], ['lignes', [['commandeId', 'commandes'], ['articleId', 'articles']]], ['paiements', [['commandeId', 'commandes']]],
  ['depenses', [['activiteId', 'activites'], ['categoriePersoId', 'categoriesPerso']]], ['financements', [['pretId', 'financements'], ['activiteId', 'activites']]],
  ['mouvementsStock', [['articleId', 'articles']]], ['champsClients', [['clienteId', 'clientes']]], ['champsOperations', [['commandeId', 'commandes']]], ['echeances', [['commandeId', 'commandes']]],
  ['argentPerso', [['activiteId', 'activites'], ['financementId', 'financements']]],
];
const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/**
 * [base] = dernière copie commune, [moi] = cet appareil, [autre] = la copie en ligne.
 * Ajouts des deux côtés gardés (renumérotés si besoin) ; modification la plus récente gardée ; une suppression n'efface jamais une modification de l'autre côté.
 */
export function fusionner(base, moi, autre) {
  const r = structuredClone(autre), nouveaux = {};
  for (const [nom, liens] of LISTES) {
    const carte = (d) => new Map((d[nom] ?? []).map((x) => [x.id, x]));
    const B = carte(base), M = carte(moi), A = carte(autre), num = (nouveaux[nom] = new Map());
    let max = Math.max(0, ...B.keys(), ...M.keys(), ...A.keys());
    for (const id of M.keys()) if (!B.has(id) && A.has(id)) num.set(id, ++max);
    const relier = (x) => { const y = { ...x }; for (const [c, l] of liens) if (nouveaux[l].has(y[c])) y[c] = nouveaux[l].get(y[c]); return y; };
    const res = new Map(A);
    for (const [id, x] of M) {
      const b = B.get(id), a = A.get(id);
      if (!b) { const n = num.get(id) ?? id; res.set(n, { ...relier(x), id: n }); }
      else if (!pareil(b, x) && (!a || pareil(a, b) || (x.modifieLe ?? 1) >= (a.modifieLe ?? 0))) res.set(id, relier(x));
    }
    for (const [id, b] of B) if (!M.has(id) && A.has(id) && pareil(A.get(id), b)) res.delete(id);
    r[nom] = [...res.values()];
  }
  // Un élément encore utilisé par l'autre appareil n'est jamais retiré
  for (let tour = 0; tour < 3; tour++) for (const [nom, liens] of LISTES) for (const [c, l] of liens) {
    const la = new Set(r[l].map((x) => x.id));
    for (const x of r[nom]) if (x[c] != null && !la.has(x[c])) {
      const y = [...(autre[l] ?? []), ...(moi[l] ?? []), ...(base[l] ?? [])].find((z) => z.id === x[c]);
      if (y) { r[l].push(y); la.add(y.id); }
    }
  }
  if (!pareil(base.profil, moi.profil) && (pareil(base.profil, autre.profil) || (moi.profil?.modifieLe ?? 0) >= (autre.profil?.modifieLe ?? 0))) r.profil = moi.profil;
  for (const k of Object.keys(moi.reglages ?? {})) if (moi.reglages[k] !== base.reglages?.[k]) r.reglages[k] = moi.reglages[k];
  const J = (x) => x?.fournisseurs?.journal ?? [], vus = new Set(J(base).map((x) => x.id));
  let j = Math.max(0, ...J(autre).map((x) => x.id));
  for (const x of J(moi)) if (!vus.has(x.id)) r.fournisseurs.journal.push({ ...x, id: ++j });
  return verifier(r);
}

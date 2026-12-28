// Lien avec Firebase (offre gratuite) : mêmes comptes et mêmes copies que l'application Android.
import * as F from './firebase.js';
import { CONFIG, EMULATEUR } from './config.js';
import { preparerCopie, ouvrirCopie } from './format.js';

const app = F.initializeApp(CONFIG);
const auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence], popupRedirectResolver: F.browserPopupRedirectResolver });
auth.languageCode = 'fr';
const db = F.getFirestore(app);
if (EMULATEUR) { F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }

export class ErreurReseau extends Error {}
export class Conflit extends Error {}
export class ReconnexionNecessaire extends Error {}
const MESSAGES = {
  'auth/email-already-in-use': 'Un compte existe déjà avec cet email. Touchez « Se connecter ».', 'auth/invalid-email': "Cet email n'est pas correct.",
  'auth/weak-password': 'Mot de passe trop court : au moins 8 caractères.', 'auth/invalid-credential': 'Email ou mot de passe incorrect.', 'auth/wrong-password': 'Email ou mot de passe incorrect.',
  'auth/user-not-found': 'Email ou mot de passe incorrect.', 'auth/user-disabled': 'Ce compte est désactivé.', 'auth/too-many-requests': "Trop d'essais. Attendez un peu, puis réessayez.",
  'auth/popup-closed-by-user': 'La connexion Google a été fermée.', 'auth/popup-blocked': "La fenêtre Google a été bloquée. Utilisez l'email.", 'auth/unauthorized-domain': "La connexion Google n'est pas encore ouverte sur ce site. Utilisez l'email.",
  'permission-denied': "Accès refusé. Reconnectez-vous, ou réessayez plus tard.", 'resource-exhausted': 'La limite gratuite du jour est atteinte. Vos données restent sur cet appareil. Réessayez demain.',
};
/** Erreurs dites en français simple. Une coupure de réseau n'est jamais une perte : les données restent sur l'appareil. */
async function appel(f) {
  let minuteur;
  if (navigator.onLine === false) throw new ErreurReseau('Pas de connexion internet. Réessayez plus tard.');
  try {
    return await Promise.race([f(), new Promise((_, non) => { minuteur = setTimeout(() => non(new ErreurReseau('La connexion est trop lente. Réessayez plus tard.')), 40000); })]);
  } catch (e) {
    if (e instanceof Conflit || e instanceof ErreurReseau || !e.code) throw e;
    if (e.code === 'auth/requires-recent-login') throw new ReconnexionNecessaire('Par sécurité, reconnectez-vous, puis recommencez.');
    if (['auth/network-request-failed', 'unavailable', 'deadline-exceeded'].includes(e.code)) throw new ErreurReseau('Pas de connexion internet. Réessayez plus tard.');
    const x = new Error(MESSAGES[e.code] ?? "Le serveur n'a pas répondu. Réessayez plus tard."); x.code = e.code; throw x;
  } finally { clearTimeout(minuteur); }
}

// ---------- Compte ----------
export const surCompte = (f) => F.onAuthStateChanged(auth, (u) => f(u && { uid: u.uid, email: u.email, google: u.providerData.some((p) => p.providerId === 'google.com'), creeLe: Date.parse(u.metadata.creationTime) }));
export const creerCompte = (email, mdp) => appel(() => F.createUserWithEmailAndPassword(auth, email.trim(), mdp));
export const connecter = (email, mdp) => appel(() => F.signInWithEmailAndPassword(auth, email.trim(), mdp));
export const connecterGoogle = () => appel(() => F.signInWithPopup(auth, new F.GoogleAuthProvider()));
export const motDePasseOublie = (email) => appel(() => F.sendPasswordResetEmail(auth, email.trim()));
export const deconnecter = () => F.signOut(auth);
export const reconnecter = (mdp) => appel(() => (mdp ? F.reauthenticateWithCredential(auth.currentUser, F.EmailAuthProvider.credential(auth.currentUser.email, mdp)) : F.reauthenticateWithPopup(auth.currentUser, new F.GoogleAuthProvider())));

// ---------- Copies : utilisateurs/{uid}/sauvegardes/{id}/morceaux/{n}, comme sur le téléphone ----------
/** La version web a UNE copie à elle, réécrite d'un seul coup (jamais à moitié) : elle ne pousse pas dehors les copies du téléphone. */
export const COPIE_WEB = 'web';
const copies = (uid) => F.collection(db, 'utilisateurs', uid, 'sauvegardes');
const copie = (uid, id) => F.doc(copies(uid), id);
const morceau = (uid, id, n) => F.doc(copie(uid, id), 'morceaux', String(n));
export const lister = (uid) => appel(async () => (await F.getDocs(copies(uid))).docs.map((x) => ({ ...x.data(), id: x.id })).filter((m) => m.complete).sort((a, b) => b.date - a.date));
export const lireCopie = (uid, meta) => appel(async () => {
  const l = await Promise.all(Array.from({ length: meta.nbMorceaux }, (_, n) => F.getDoc(morceau(uid, meta.id, n))));
  if (l.some((x) => !x.exists())) throw new Error('Une partie de cette copie manque. Réessayez dans un instant.');
  return ouvrirCopie(meta, l.map((x) => x.get('donnees').toUint8Array()));
});
/** [attendue] = date de la copie web dont on est parti (0 = aucune). Si un autre appareil a écrit entre-temps : [Conflit], rien n'est écrasé. */
export async function ecrireCopieWeb(uid, texte, { attendue, version, protegee, sansDonnees }) {
  const date = Date.now(), { meta, morceaux } = await preparerCopie(texte, { date, versionApp: version, protegee, automatique: true, sansDonnees });
  await appel(() => F.runTransaction(db, async (t) => {
    const ici = await t.get(copie(uid, COPIE_WEB)), avant = ici.exists() ? ici.data() : null;
    if (avant && avant.date !== attendue) throw new Conflit('Un autre appareil a enregistré.');
    morceaux.forEach((o, n) => t.set(morceau(uid, COPIE_WEB, n), { n, donnees: F.Bytes.fromUint8Array(o) }));
    for (let n = morceaux.length; n < (avant?.nbMorceaux ?? 0); n++) t.delete(morceau(uid, COPIE_WEB, n));
    t.set(copie(uid, COPIE_WEB), meta);
  }));
  return date;
}

// ---------- Suivi (déjà annoncé dans l'accord) et compte testeur ----------
export const noterPassage = (uid, creeLe, version) => appel(() => F.setDoc(F.doc(db, 'utilisateurs', uid), { creeLe, derniereActivite: Date.now(), versionWeb: version }, { merge: true }));
export const lireTesteur = (uid) => appel(async () => (await F.getDoc(F.doc(db, 'testeurs', uid))).data() ?? null);
export const inscrireTesteur = (uid, t) => appel(() => F.setDoc(F.doc(db, 'testeurs', uid), t));
export const majTesteur = (uid, t) => appel(() => F.updateDoc(F.doc(db, 'testeurs', uid), t));
/** Les avis et la liste des testeurs n'existent sur le serveur qu'avec les nouvelles règles. Avant, 'config/beta' (public) est refusé : on le dit simplement au lieu d'échouer. */
let avisOuverts = true;
export const lireBeta = async () => { try { const c = await appel(async () => (await F.getDoc(F.doc(db, 'config', 'beta'))).data() ?? null); avisOuverts = true; return c; } catch (e) { if (e.code === 'permission-denied') avisOuverts = false; throw e; } };
export const ecrireBeta = (c) => appel(() => F.setDoc(F.doc(db, 'config', 'beta'), c));

// ---------- Avis ----------
export const envoyerAvis = (uid, a, image) => appel(async () => {
  if (!avisOuverts) await lireBeta().catch(() => {});
  if (!avisOuverts) throw new Error("Les avis en ligne ouvrent bientôt. En attendant, écrivez-nous sur WhatsApp : menu ☰ › Aide.");
  const ref = F.doc(F.collection(db, 'avis')), lot = F.writeBatch(db);
  lot.set(ref, { ...a, uid, date: Date.now(), statut: 'nouveau', capture: !!image });
  if (image) lot.set(F.doc(ref, 'capture', 'image'), { uid, type: 'image/jpeg', donnees: F.Bytes.fromUint8Array(image) });
  await lot.commit();
});
export const mesAvis = (uid) => appel(async () => (!avisOuverts ? [] : (await F.getDocs(F.query(F.collection(db, 'avis'), F.where('uid', '==', uid)))).docs.map((x) => ({ ...x.data(), id: x.id })).sort((a, b) => b.date - a.date)));

export const retirerAvis = (id) => appel(async () => { const ref = F.doc(db, 'avis', id), a = await F.getDoc(ref), lot = F.writeBatch(db); if (a.get('capture')) lot.delete(F.doc(ref, 'capture', 'image')); lot.delete(ref); await lot.commit(); });

// ---------- Espace administrateur : les règles du serveur refusent tout à une personne qui n'est pas administratrice ----------
export const estAdmin = (uid) => appel(async () => (await F.getDoc(F.doc(db, 'admins', uid))).exists());
export const tousLesAvis = (n = 500) => appel(async () => (await F.getDocs(F.query(F.collection(db, 'avis'), F.orderBy('date', 'desc'), F.limit(n)))).docs.map((x) => ({ ...x.data(), id: x.id })));
export const compterTesteurs = () => appel(async () => {
  const t = F.collection(db, 'testeurs'), n = async (q) => (await F.getCount(q)).data().count;
  const [inscrits, actifs7, actifs30] = await Promise.all([n(t), n(F.query(t, F.where('derniereActivite', '>=', Date.now() - 7 * 864e5))), n(F.query(t, F.where('derniereActivite', '>=', Date.now() - 30 * 864e5)))]);
  return { inscrits, actifs7, actifs30 };
});
export const listerTesteurs = () => appel(async () => (await F.getDocs(F.query(F.collection(db, 'testeurs'), F.orderBy('creeLe', 'desc'), F.limit(300)))).docs.map((x) => ({ ...x.data(), uid: x.id })));
export const changerAvis = (id, statut) => appel(() => F.updateDoc(F.doc(db, 'avis', id), { statut }));
export const lireCapture = (id) => appel(async () => { const x = await F.getDoc(F.doc(db, 'avis', id, 'capture', 'image')); return x.exists() ? new Blob([x.get('donnees').toUint8Array()], { type: 'image/jpeg' }) : null; });

// 0.76 : offres (abonnements/{uid}) et blocage d'un catalogue abusif
export const listerOffres = () => appel(async () => (await F.getDocs(F.query(F.collection(db, 'abonnements'), F.orderBy('subscription_end_date'), F.limit(500)))).docs.map((x) => ({ ...x.data(), uid: x.id })));
/** Ouvre ou prolonge une offre. Même offre encore en cours : les mois s'ajoutent à la suite. Transaction : deux touches ne comptent pas deux fois par erreur. */
export const ouvrirOffre = (uid, plan, mois, montant, moyen, vuFin) => appel(() => F.runTransaction(db, async (t) => {
  const ref = F.doc(db, 'abonnements', uid), x = await t.get(ref), a = x.exists() ? x.data() : null, maj = Date.now();
  if ((a?.subscription_end_date ?? 0) !== vuFin) throw new Conflit('Cette offre vient de changer. Rouvrez la page, puis recommencez.');
  const d = new Date(a?.plan === plan && a.subscription_end_date > maj ? a.subscription_end_date : maj), j = d.getDate(); d.setMonth(d.getMonth() + mois); if (d.getDate() !== j) d.setDate(0);
  t.set(ref, { plan, subscription_end_date: d.getTime(), moyen, mois, montant, maj }); return d.getTime();
}));
export const arreterOffre = (uid) => appel(() => F.setDoc(F.doc(db, 'abonnements', uid), { plan: 'free', subscription_end_date: 0, maj: Date.now() }));
export const listerBlocages = () => appel(async () => (await F.getDocs(F.collection(db, 'blocages'))).docs.map((x) => ({ ...x.data(), uid: x.id })));
export const bloquerCatalogue = (lien) => appel(async () => {
  const ref = F.doc(db, 'catalogues', lien), c = await F.getDoc(ref); if (!c.exists()) throw new Error("Aucun catalogue n'a ce lien.");
  const lot = F.writeBatch(db); lot.set(F.doc(db, 'blocages', c.get('uid')), { lien, date: Date.now() }); lot.update(ref, { actif: false }); await lot.commit();
});
export const debloquer = (uid) => appel(() => F.deleteDoc(F.doc(db, 'blocages', uid)));

// ---------- Suppression du compte : toutes les données en ligne, puis le compte ----------
export const toutSupprimer = (uid) => appel(async () => {
  const refs = [];
  for (const m of (await F.getDocs(copies(uid))).docs) { for (const x of (await F.getDocs(F.collection(m.ref, 'morceaux'))).docs) refs.push(x.ref); refs.push(m.ref); }
  await lireBeta().catch((e) => { if (e.code !== 'permission-denied') throw e; });   // sait si avis et fiches testeur peuvent exister
  if (avisOuverts) for (const a of (await F.getDocs(F.query(F.collection(db, 'avis'), F.where('uid', '==', uid)))).docs) { if (a.get('capture')) refs.push(F.doc(a.ref, 'capture', 'image')); refs.push(a.ref); }
  if (avisOuverts) refs.push(F.doc(db, 'testeurs', uid)); refs.push(F.doc(db, 'utilisateurs', uid));
  // 0.75.1 : les photos envoyées par le téléphone partent aussi
  for (const p of (await F.getDocs(F.collection(db, 'utilisateurs', uid, 'photos'))).docs) refs.push(p.ref); refs.push(F.doc(db, 'utilisateurs', uid, 'listes', 'photos'));
  // 0.73 : le catalogue public part aussi (sinon il resterait en ligne sans personne pour le retirer). Pages et anciens
  // produits d'abord, l'en-tête ensuite : les règles vérifient le propriétaire dans l'en-tête.
  const catalogues = (await F.getDocs(F.query(F.collection(db, 'catalogues'), F.where('uid', '==', uid)))).docs;
  for (const c of catalogues) {
    for (let n = 0; n < Math.min(10, Math.max(Number(c.get('pages')) || 0, (c.get('pe') || []).length)); n++) refs.push(F.doc(c.ref, 'pages', String(n)));
    for (const p of (await F.getDocs(F.collection(c.ref, 'produits'))).docs) refs.push(p.ref);
  }
  for (const c of catalogues) refs.push(c.ref);
  for (let i = 0; i < refs.length; i += 300) { const lot = F.writeBatch(db); refs.slice(i, i + 300).forEach((r) => lot.delete(r)); await lot.commit(); }
  // 0.76 : l'offre aussi ; refus toléré tant que les règles 0.76 ne sont pas publiées
  await F.deleteDoc(F.doc(db, 'abonnements', uid)).catch((e) => { if (e.code !== 'permission-denied') throw e; });
  await F.deleteUser(auth.currentUser);
});

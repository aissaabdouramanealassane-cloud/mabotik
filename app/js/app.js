// Démarrage de MABOTIK web : compte, menu ☰, passage d'une page à l'autre, réglages.
import * as N from './nuage.js';
import * as Y from './synchro.js';
import * as C from './calculs.js';
import * as A from './actions.js';
import * as V from './vues.js';
import * as T from './beta.js';
import { encoder, decoder, chiffrer, MotDePasseNecessaire } from './format.js';
import { EMULATEUR, GOOGLE, VERSION_WEB, WHATSAPP_AIDE } from './config.js';
import { h, i, haut, vide, champ, choix, feuille, fermerFeuilles, confirmer, demanderMotDePasse, toast, $ } from './ui.js';

const { S } = Y, { B } = T, page = $('main'), menu = $('#menu');
let compte = null, etat = 'chargement', erreurDepart = '', installer = null, enCreation = false;
const theme = () => { const t = localStorage.getItem('theme') ?? 'auto'; document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair') : t; };
theme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

// ================= Entrée : bienvenue, inscription, connexion =================
const logo = () => h`<img class="logo" src="${document.documentElement.dataset.theme === 'sombre' ? 'img/logo-clair.png' : 'img/logo-sombre.png'}" alt="MABOTIK">`;
const bandeauBeta = () => (T.enBeta() ? h`<p class="etat or">Version de test</p>` : '');
const google = (t) => (GOOGLE ? h`<button class="btn second" data-a="google">${t}</button>` : '');
// Le même accord pour tout nouveau compte : par email à l'inscription, par Google au premier pas (avant tout envoi en ligne).
const accords = () => h`<div class="carte petit"><p><b>Vos données en ligne.</b> MABOTIK garde une copie de vos données (clients, ventes, dépenses, produits) chez Google Firebase, en Europe, dans votre espace. Les autres utilisateurs ne peuvent pas la lire. Vous pouvez tout supprimer quand vous voulez.</p></div>
    <label class="coche"><input type="checkbox" name="accord" required> <span>J'accepte que la copie de mes données soit gardée en ligne, comme expliqué ci-dessus.</span></label><label class="coche"><input type="checkbox" name="conditions" required> <span>J'accepte les <a href="../conditions.html" target="_blank" rel="noopener">conditions d'utilisation</a> et j'ai lu la page <a href="../confidentialite.html" target="_blank" rel="noopener">confidentialité</a>.</span></label>`;
// Compresser les copies demande un navigateur récent (iPhone : iOS 16.4). Sinon, on le dit avant la création du compte.
const tropAncien = () => h`<div class="accueilCompte">${logo()}<h1 class="btns" tabindex="-1">Votre navigateur est trop ancien</h1><p class="doux">${IOS ? 'MABOTIK demande iOS 16.4 ou plus récent. Sur votre iPhone : Réglages › Général › Mise à jour logicielle.' : 'Mettez votre navigateur à jour, puis revenez.'}</p></div>`;
const entree = {
  bienvenue: () => h`<div class="accueilCompte">${logo()}${bandeauBeta()}<h1 class="btns" tabindex="-1">Vos ventes, votre caisse, vos clients. Au clair.</h1><p class="doux">MABOTIK dans votre navigateur, avec le même compte que sur Android. Cette version est moins complète que l’application Android.</p>
    ${T.inscriptionsOuvertes() ? h`<a class="btn" href="#/inscription">Créer mon compte</a>` : h`<p class="avisBandeau">${i('cadenas')}<span>Les inscriptions sont fermées pour le moment. Si vous avez déjà un compte, vous pouvez vous connecter.</span></p>`}<a class="btn second" href="#/connexion">J'ai déjà un compte</a><p class="doux petit btns"><a href="../">Découvrir MABOTIK</a> · <a href="../confidentialite.html">Confidentialité</a> · <a href="../conditions.html">Conditions</a></p></div>`,
  inscription: () => (!T.inscriptionsOuvertes() ? entree.bienvenue() : h`<div class="accueilCompte"><a class="texteBtn" href="#/bienvenue">${i('retour')} Retour</a><h1 class="btns" tabindex="-1">Créer mon compte</h1><p class="doux">Votre compte sert à retrouver vos données sur votre téléphone et sur le web.</p>${google('Continuer avec Google')}<form data-f="inscription">${champ('email', 'Email', { type: 'email', required: true, autocomplete: 'email', maxlength: 120 })}${champ('mdp', 'Mot de passe', { type: 'password', required: true, minlength: 8, autocomplete: 'new-password', aide: '(8 caractères ou plus)' })}
    ${accords()}<p class="erreur" role="alert"></p><button class="btn">Créer mon compte</button></form></div>`),
  connexion: () => h`<div class="accueilCompte"><a class="texteBtn" href="#/bienvenue">${i('retour')} Retour</a><h1 class="btns" tabindex="-1">Se connecter</h1><p class="doux">Utilisez le même email que sur votre téléphone.</p>${google('Continuer avec Google')}<form data-f="connexion">${champ('email', 'Email', { type: 'email', required: true, autocomplete: 'email' })}${champ('mdp', 'Mot de passe', { type: 'password', required: true, autocomplete: 'current-password' })}<p class="erreur" role="alert"></p><button class="btn">Se connecter</button></form><button class="texteBtn" data-a="oubli">Mot de passe oublié ?</button>${GOOGLE ? '' : h`<p class="doux petit">Compte créé avec Google sur le téléphone ? Touchez « Mot de passe oublié » pour choisir un mot de passe.</p>`}</div>`,
};
const premierPas = () => h`<div class="accueilCompte">${logo()}<h1 tabindex="-1">Votre activité</h1><p class="doux">Trois réponses, et c'est prêt.</p><form data-f="premierPas">${champ('nom', 'Votre nom', { required: true, maxlength: 80, autocomplete: 'name' })}${champ('entreprise', 'Nom de votre commerce', { aide: '(facultatif)', maxlength: 80, autocomplete: 'organization' })}<fieldset class="etoiles"><legend>Votre métier</legend></fieldset><div class="metiers">${Object.entries(C.CATEGORIES).map(([k, [, t, s]]) => h`<label><input type="radio" name="categorie" value="${k}" required><span><b>${t}</b><small>${s}</small></span></label>`)}</div>${choix('pays', 'Votre pays', Object.entries(C.PAYS).map(([k, v]) => [k, v[0]]), 'NE')}${champ('telephone', 'Téléphone', { type: 'tel', aide: '(facultatif)', maxlength: 30, autocomplete: 'tel' })}${compte?.google ? accords() : ''}<p class="erreur" role="alert"></p><button class="btn">Commencer</button></form><button class="texteBtn" data-a="deconnecter">Utiliser un autre compte</button></div>`;
const attente = (t) => h`<div class="accueilCompte">${logo()}<p class="doux" role="status">${t}</p></div>`;

// ================= Menu =================
const MENU = [['', 'maison', 'Accueil'], ['vendre', 'vendre', 'Vendre'], ['commandes', 'commandes', 'Commandes'], ['produits', 'sac', 'Produits'], ['clients', 'gens', 'Clients'], ['argent', 'argent', 'Argent'], ['resultats', 'barres', 'Résultats'], ['historique', 'recu', 'Historique']];
const ETATS = { ok: ['nuage', 'Tout est enregistré en ligne'], attente: ['nuage', 'Enregistré ici, envoi bientôt'], envoi: ['nuage', 'Envoi en cours…'], hors: ['nuageNon', 'Pas de réseau : gardé sur cet appareil'], erreur: ['nuageNon', 'Pas encore envoyé : toucher pour voir'] };
function dessinerMenu(route) {
  if (etat !== 'pret') { menu.innerHTML = ''; return; }
  const p = S.donnees.profil, o = C.operations(S.donnees).filter((x) => x.enCours).length, [ic, t] = ETATS[S.etat];
  menu.innerHTML = h`<a class="qui lienMenu" href="#/reglages"><span class="lettre">${[...(p.entreprise || p.nom)][0]?.toUpperCase()}</span><span><b>${p.entreprise || p.nom}</b><small>${T.enBeta() ? 'Version de test' : 'Mon espace'}</small></span></a><nav aria-label="Menu principal">${MENU.filter(([r]) => !r || T.ouverte(r)).map(([r, ico, n]) => h`<a href="#/${r}" ${r === route || (r === 'commandes' && route === 'op') || (r === 'produits' && route === 'produit') || (r === 'clients' && route === 'client') || (r === 'vendre' && ['panier', 'ok'].includes(route)) ? h`aria-current="page"` : ''}>${i(ico)}<span>${n}</span>${r === 'commandes' && o ? h`<i class="compte">${o}</i>` : ''}</a>`)}<hr>${B.admin ? h`<a href="#/admin" ${route === 'admin' ? h`aria-current="page"` : ''}>${i('tableau')}<span>Espace administrateur</span></a>` : ''}<a href="#/reglages" ${route === 'reglages' ? h`aria-current="page"` : ''}>${i('regler')}<span>Réglages</span></a><a href="#/aide" ${route === 'aide' ? h`aria-current="page"` : ''}>${i('aide')}<span>Aide</span></a></nav><button class="avis" data-a="donnerAvis">${i('avis')} DONNER MON AVIS</button><button id="etatNuage" data-a="etatNuage">${i(ic)}<span>${t}</span></button>`;
}
const fermerMenu = () => { if (!document.body.classList.contains('menuOuvert')) return; document.body.classList.remove('menuOuvert'); $('.btnMenu')?.focus(); };

// ================= Réglages et aide =================
const quand = (ms) => new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
function reglages() {
  const p = S.donnees.profil, r = S.donnees.reglages, t = localStorage.getItem('theme') ?? 'auto';
  return h`${haut('Réglages')}<div class="deux"><form data-f="profil"><h2 class="titre">Mon commerce</h2>${champ('nom', 'Votre nom', { valeur: p.nom, required: true, maxlength: 80 })}${champ('entreprise', 'Nom du commerce', { valeur: p.entreprise, maxlength: 80 })}${champ('telephone', 'Téléphone', { type: 'tel', valeur: p.telephone, maxlength: 30 })}${champ('ville', 'Ville', { valeur: p.ville, maxlength: 60 })}${choix('pays', 'Pays', Object.entries(C.PAYS).map(([k, v]) => [k, v[0]]), r.pays ?? 'NE')}<div class="rangee">${champ('mynita', 'Numéro MyNITA', { type: 'tel', valeur: r.numero_mynita, maxlength: 30 })}${champ('amanata', 'Numéro Amana Ta', { type: 'tel', valeur: r.numero_amanata, maxlength: 30 })}</div><p class="doux petit">Ces numéros sont écrits dans vos messages WhatsApp. MABOTIK ne reçoit pas l'argent et ne demande jamais de code secret.</p><p class="erreur" role="alert"></p><button class="btn btns">Enregistrer</button></form>
  <div><h2 class="titre">Apparence</h2><div class="puces">${[['auto', 'Comme mon appareil'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, n]) => h`<button class="puce" data-a="theme" data-v="${k}" aria-pressed="${t === k ? 'true' : 'false'}">${n}</button>`)}</div>${installer ? h`<button class="btn second" data-a="installer">${i('installer')} Installer MABOTIK sur cet appareil</button>` : IOS && !INSTALLE ? h`<button class="btn second" data-a="astuceIos">${i('installer')} Mettre MABOTIK sur l’écran d’accueil</button>` : ''}
  <h2 class="titre">Mes données</h2><section class="carte"><p>${S.envoyeLe ? `Dernier envoi en ligne : ${quand(S.envoyeLe)}.` : 'Pas encore envoyées en ligne.'}${S.sale ? ' Des changements attendent d’être envoyés.' : ''}</p>${S.mdp ? h`<p class="doux petit btns">Votre copie est protégée par votre mot de passe des sauvegardes.</p>` : ''}</section><button class="btn second" data-a="envoyer">${i('nuage')} Envoyer maintenant</button><button class="btn second" data-a="telecharger">${i('installer')} Télécharger une sauvegarde</button><button class="btn second" data-a="restaurer">Ouvrir une sauvegarde</button>${S.avant ? h`<button class="btn second" data-a="remettre">Remettre mes données du ${quand(S.avant.date)}</button>` : ''}<input type="file" id="fichier" hidden data-restaurer>
  <h2 class="titre">Mon compte</h2><section class="carte"><p>${compte.email}</p></section><button class="btn second" data-a="deconnecter">Se déconnecter</button><button class="btn danger" data-a="supprimerCompte">Supprimer mon compte et mes données</button><p class="doux petit btns">MABOTIK ${VERSION_WEB}</p></div></div>`;
}
const QUESTIONS = [
  ['Est-ce que mes données sont les mêmes que sur mon téléphone ?', "Oui, avec le même compte. Mais l'échange n'est pas instantané. Le téléphone envoie une copie de temps en temps : quand une copie plus récente existe, MABOTIK web vous propose de l'ouvrir. Dans l'autre sens, sur le téléphone, allez dans Réglages, puis Compte en ligne, et récupérez la copie la plus récente. Le plus simple : travaillez sur un seul appareil à la fois."],
  ['Et sans internet ?', "Il faut internet pour la première connexion. Ensuite, si le réseau coupe, vous pouvez continuer : tout est gardé sur l'appareil et part en ligne au retour du réseau. Ne vous déconnectez pas avant l'envoi."],
  ["Est-ce que MABOTIK reçoit l'argent ?", "Non. MyNITA, Amana Ta et les autres moyens servent à noter comment on vous a payé(e). L'argent va directement chez vous. MABOTIK ne demande jamais de code secret."],
  ['Pourquoi mon bénéfice est « à compléter » ?', "MABOTIK doit savoir ce que vos produits vous coûtent. Ouvrez Produits et remplissez « Il vous coûte »."],
  ['Que fait seulement le téléphone ?', "Les photos des produits, le scanner, l'adashe, les fournisseurs, « Je me paie », les reçus en image et les rappels sont dans l'application Android. Ces données restent dans votre compte : le web ne les efface pas."],
  ['Qui peut voir mes données ?', "Vous, avec votre compte. Les autres utilisateurs ne peuvent pas. L'espace administrateur montre seulement les avis, les métiers et le nombre de testeurs. La responsable de MABOTIK gère le serveur : elle pourrait techniquement accéder aux copies, mais ne les consulte pas, sauf si vous lui demandez de l'aide."],
];
const aide = () => h`${haut('Aide')}${QUESTIONS.map(([q, r]) => h`<details class="carte"><summary><b>${q}</b></summary><p class="btns doux">${r}</p></details>`)}<a class="btn wa" href="https://wa.me/${WHATSAPP_AIDE}?text=${encodeURIComponent("Bonjour, j'ai une question sur MABOTIK web : ")}" target="_blank" rel="noopener">${i('wa')} Poser une question sur WhatsApp</a><a class="btn second" href="#/avis">${i('avis')} Donner mon avis</a>`;

// ================= Passage d'une page à l'autre =================
let derniere = null;
const lireRoute = () => { const [r = '', p] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'); return [r, p]; };
function bandeaux(route) {
  if (route !== '') return '';
  return h`${S.telephone ? h`<section class="avisBandeau">${i('telephone')}<p><b>Une copie plus récente de votre téléphone existe</b> (${quand(S.telephone.date)}).<br><button class="texteBtn" data-a="voirTelephone">Choisir quoi faire</button></p></section>` : ''}${S.etat === 'erreur' ? h`<section class="avisBandeau">${i('nuageNon')}<p>${S.message} Vos données sont gardées sur cet appareil.</p></section>` : ''}${T.enBeta() && !localStorage.getItem('betaVu') ? h`<section class="avisBandeau">${i('avis')}<p><b>Vous testez MABOTIK web.</b> Dites-nous ce qui marche et ce qui bloque, avec le bouton « Donner mon avis ».</p><button class="rond" data-a="betaVu" aria-label="Fermer">${i('croix')}</button></section>` : ''}`;
}
/** [liste] : seule la recherche a changé, on ne touche pas au champ où la personne écrit. */
function dessiner(liste = false) {
  let [r, p] = lireRoute(); document.body.classList.toggle('connecte', etat === 'pret');
  if (etat !== 'pret') {
    page.innerHTML = etat === 'chargement' ? attente('Ouverture de votre espace…') : etat === 'panne' ? h`<div class="accueilCompte">${logo()}<h1 tabindex="-1">Un petit souci</h1><p class="doux">${erreurDepart}</p><button class="btn" data-a="reessayer">Réessayer</button><button class="btn second" data-a="deconnecter">Se déconnecter</button></div>` : etat === 'premierPas' ? premierPas() : (typeof CompressionStream === 'undefined' ? tropAncien : entree[r] ?? entree.bienvenue)();
    dessinerMenu(); derniere = null; return;
  }
  const nouvelle = derniere !== location.hash; if (nouvelle) { V.nouvellePage(); if (r !== 'avis') B.page = r || 'accueil'; }
  const base = { panier: 'vendre', ok: 'vendre', op: '', produit: 'produits', client: 'clients' }[r] ?? r, vue = { reglages, aide, avis: T.avis, admin: T.admin }[r] ?? V.vues[r] ?? V.vues[''];
  const html = base in T.FONCTIONS && !T.ouverte(base) ? h`${haut(T.FONCTIONS[base])}${vide('cadenas', 'Pas encore ouvert', 'Cette partie sera ouverte plus tard pendant le test.')}` : h`${vue(p)}`;
  if (liste && $('#zoneListe')) { const d = document.createElement('div'); d.innerHTML = html; $('#zoneListe').innerHTML = $('#zoneListe', d).innerHTML; return; }
  page.innerHTML = String(html).replace('</header>', '</header>' + bandeaux(r));
  document.querySelectorAll('[data-l]').forEach((x) => { x.style.width = x.dataset.l + '%'; });
  dessinerMenu(MENU.some(([m]) => m === r) || ['op', 'produit', 'client', 'panier', 'ok', 'reglages', 'aide', 'admin'].includes(r) ? r : r === 'avis' ? 'avis' : '');
  document.title = `${$('h1', page)?.textContent || 'MABOTIK'} · MABOTIK`;
  if (nouvelle) { derniere = location.hash; scrollTo(0, 0); fermerFeuilles(); if (document.activeElement === document.body) $('h1', page)?.focus({ preventScroll: true }); }
  if (r === 'avis') T.apresAvis(compte); if (r === 'admin') T.apresAdmin(p);
}
V.surDessin(dessiner);
Y.surChangement(() => {
  if (etat !== 'pret' || !S.donnees) return; const [r] = lireRoute(); dessinerMenu(r);
  // On ne redessine jamais une page où la personne est en train d'écrire
  if (!document.querySelector('dialog') && !page.querySelector('form') && !page.contains(document.activeElement?.closest?.('input'))) dessiner();
});
addEventListener('hashchange', () => { fermerMenu(); dessiner(); });

// ================= Compte : ouverture, première fois, fermeture =================
async function demarrer(u) {
  compte = u; if (!u) { etat = 'dehors'; dessiner(); return; }
  if (enCreation) return;
  etat = 'chargement'; dessiner();
  try {
    const existe = await Y.ouvrirEspace(u.uid, demanderMotDePasse); if (compte?.uid !== u.uid) return;
    B.admin = false; N.estAdmin(u.uid).then((a) => { if (a) { B.admin = true; if (etat === 'pret') dessiner(); } }).catch(() => {});
    etat = existe ? 'pret' : 'premierPas'; if (['bienvenue', 'connexion', 'inscription'].includes(lireRoute()[0])) history.replaceState(null, '', '#/'); dessiner();
    if (existe) T.noterVisite(u);
  } catch (e) { etat = 'panne'; erreurDepart = e instanceof MotDePasseNecessaire ? 'Il faut le mot de passe de vos sauvegardes pour ouvrir vos données. Rien n’a été changé.' : e.message; dessiner(); }
}
async function sortir() { const u = compte; await Y.fermerEspace(); V.viderEcrans(); B.admin = false; B.testeur = null; await N.deconnecter(); if (u) location.hash = '#/bienvenue'; }
const agirPuis = async (f, t) => { await f(); dessiner(); if (t) toast(t); };

const gestes = {
  menu() { document.body.classList.add('menuOuvert'); $('a', menu)?.focus({ preventScroll: true }); }, fermer: (e) => e.closest('dialog').close(), donnerAvis() { fermerMenu(); V.aller('avis'); }, betaVu() { localStorage.setItem('betaVu', '1'); dessiner(); },
  google: async () => { await N.connecterGoogle(); }, reessayer: () => demarrer(compte), theme(e) { localStorage.setItem('theme', e.dataset.v); theme(); dessiner(); },
  oubli() { feuille('Mot de passe oublié', h`<p class="doux">Vous recevrez un email avec un lien pour choisir un nouveau mot de passe.</p><form data-f="oubli">${champ('email', 'Email', { type: 'email', required: true, valeur: $('[name=email]')?.value })}<p class="erreur" role="alert"></p><button class="btn">Recevoir le lien</button></form>`); },
  astuceIos() { astuceIos(true); },
  async installer() { installer.prompt(); await installer.userChoice; installer = null; dessiner(); },
  async envoyer() { if (!S.sale) { toast('Tout est déjà en ligne'); return; } await Y.envoyer(); dessiner(); toast('Envoyé en ligne'); },
  etatNuage() { feuille('Vos données', h`<p>${S.etat === 'ok' ? `Tout est enregistré en ligne${S.envoyeLe ? ', ' + quand(S.envoyeLe) : ''}.` : S.message || 'Enregistré sur cet appareil. L’envoi en ligne se fait tout seul.'}</p>${S.etat === 'ok' ? '' : h`<button class="btn btns" data-a="envoyer">Envoyer maintenant</button>`}`); },
  async telecharger() {
    if (!S.mdp && !(await confirmer('Télécharger une sauvegarde ?', 'Ce fichier contient vos clients et vos chiffres. Gardez-le dans un endroit sûr et ne le partagez pas.', 'Télécharger', false))) return;
    let t = await encoder(S.donnees); if (S.mdp) t = await chiffrer(t, S.mdp); T.telecharger(`mabotik-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`, t, 'application/json');
  },
  restaurer() { $('#fichier').click(); }, async remettre() { if (await confirmer('Remettre ces données ?', 'Les données d’avant reviennent. Celles de maintenant sont mises de côté : vous pourrez les reprendre.', 'Remettre', false)) await agirPuis(Y.remettreAvant, 'Données remises'); },
  async voirTelephone() {
    const m = S.telephone, d = feuille('Quelle copie utiliser ?', h`<p class="doux">Votre téléphone a envoyé une copie le ${quand(m.date)}. Elle est différente de celle du web. MABOTIK ne mélange pas les deux, pour ne jamais compter une vente deux fois.</p><button class="btn btns" data-a="prendreTelephone">Utiliser celle du téléphone</button><button class="btn second" data-a="garderWeb">Garder celle du web</button><p class="doux petit btns">Si vous prenez celle du téléphone, les données du web sont mises de côté sur cet appareil : vous pourrez les remettre dans Réglages.</p>`); return d;
  },
  async prendreTelephone() { fermerFeuilles(); await agirPuis(() => Y.prendreTelephone(demanderMotDePasse), 'Données du téléphone ouvertes'); }, async garderWeb() { fermerFeuilles(); await agirPuis(Y.garderWeb); },
  async deconnecter() {
    if (S.sale) { toast('Envoi de vos derniers changements…'); try { await Y.envoyer(); } catch { if (!(await confirmer('Attention : pas encore en ligne', 'Des changements ne sont pas encore envoyés. Si vous sortez maintenant, ils seront perdus.', 'Sortir et les perdre'))) return; } }
    await sortir();
  },
  supprimerCompte() { feuille('Supprimer mon compte', h`<p class="doux">Votre compte, toutes vos copies en ligne (celles du téléphone aussi) et vos avis seront effacés pour toujours. Les données gardées dans l'application du téléphone ne sont pas touchées.</p><form data-f="supprimerCompte">${compte.google ? '' : champ('mdp', 'Votre mot de passe', { type: 'password', required: true, autocomplete: 'current-password' })}<label class="coche"><input type="checkbox" name="sur" required> Je comprends que c'est définitif.</label><p class="erreur" role="alert"></p><button class="btn danger">Supprimer pour toujours</button></form>`); },
  ...V.gestes, ...T.gestes,
};
const formulaires = {
  async inscription(v) {
    await T.chargerConfig(); if (!T.inscriptionsOuvertes()) throw new A.Refus('Les inscriptions sont fermées pour le moment.');
    await N.creerCompte(v.email, v.mdp);
  },
  connexion: (v) => N.connecter(v.email, v.mdp),
  async oubli(v) { await N.motDePasseOublie(v.email); fermerFeuilles(); toast("Si un compte existe avec cet email, un lien vient d'être envoyé."); },
  async premierPas(v) {
    try { await T.inscrire({ uid: compte.uid }); } catch (e) { if (e.code === 'permission-denied' && !T.inscriptionsOuvertes()) throw new A.Refus('Les inscriptions sont fermées pour le moment.'); }
    await Y.agir((d) => A.creerEspace(d, v)); C.choisirPays(v.pays); etat = 'pret'; history.replaceState(null, '', '#/'); dessiner(); Y.envoyer().catch(() => {}); T.noterVisite(compte);
  },
  async profil(v) { await Y.agir((d) => A.modifierProfil(d, v)); C.choisirPays(v.pays); dessiner(); toast('Enregistré'); },
  async supprimerCompte(v) { await N.reconnecter(v.mdp); const uid = compte.uid; await N.toutSupprimer(uid); fermerFeuilles(); await Y.fermerEspace(); V.viderEcrans(); location.hash = '#/bienvenue'; toast('Votre compte et vos données en ligne sont supprimés.'); },
  ...V.formulaires, ...T.formulaires,
};
async function restaurer(f) {
  if (!f) return; const t = await f.text(); let mdp = null, r;
  for (;;) { try { r = await decoder(t, mdp); break; } catch (e) { if (!(e instanceof MotDePasseNecessaire)) throw e; mdp = await demanderMotDePasse(e.message); if (!mdp) return; } }
  if (!r.donnees.profil) throw new A.Refus('Cette sauvegarde ne contient pas de profil.');
  if (await confirmer('Ouvrir cette sauvegarde ?', `Elle date du ${quand(r.creeLe)} et contient ${r.donnees.commandes.length} opérations. Vos données actuelles sont mises de côté : vous pourrez les remettre.`, 'Ouvrir', false)) await agirPuis(() => Y.remplacer(r.donnees), 'Sauvegarde ouverte');
}

// ================= Écoute des gestes (un seul endroit) =================
const dire = (e, zone) => { if (!(e instanceof Error) || !e.message) return; if (!(e instanceof A.Refus) && EMULATEUR) console.warn(e); const z = zone?.querySelector('.erreur'); if (z) { z.textContent = e.message; z.scrollIntoView({ block: 'center' }); } else toast(e.message); };
document.addEventListener('click', async (ev) => {
  if (ev.target.id === 'fondMenu') { fermerMenu(); return; } if (ev.target.closest('#menu a')) fermerMenu();
  const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return; const f = gestes[el.dataset.a]; if (!f) return;
  el.disabled = true; try { await f(el, ev); } catch (e) { dire(e); } finally { el.disabled = false; }
});
document.addEventListener('submit', async (ev) => {
  const fo = ev.target; if (!fo.dataset.f) return; ev.preventDefault(); const b = fo.querySelector('button.btn:not([type=button])'), z = fo.querySelector('.erreur'); if (b.disabled) return; if (z) z.textContent = '';
  b.disabled = true; try { await formulaires[fo.dataset.f](Object.fromEntries(new FormData(fo)), fo, compte); } catch (e) { dire(e, fo); } finally { b.disabled = false; }
});
document.addEventListener('input', (ev) => V.frappe(ev.target));
document.addEventListener('change', (ev) => { if (ev.target.matches('[data-restaurer]')) { const f = ev.target.files[0]; ev.target.value = ''; restaurer(f).catch((e) => dire(e)); } else T.changement(ev.target); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fermerMenu(); });
// iPhone et iPad : pas de bouton « Installer » (règle d'Apple). On montre une fois comment l'ajouter à l'écran d'accueil.
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const INSTALLE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function astuceIos(forcer) {
  if (!IOS || INSTALLE || document.querySelector('.astuceIos')) return;
  if (!forcer && localStorage.getItem('astuceIosVue')) return;
  const safari = !/CriOS|FxiOS|EdgiOS|GSA\//.test(navigator.userAgent);
  const d = document.createElement('div'); d.className = 'astuceIos'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Mettre MABOTIK sur l’écran d’accueil');
  d.innerHTML = '<b class="titreIos">Mettre MABOTIK sur votre écran d’accueil</b><ol>'
    + (safari ? '' : '<li>Ouvrez ce lien dans <b>Safari</b> si le bouton Partager n’apparaît pas.</li>')
    + '<li>Touchez <b>Partager</b> <span class="ios-ico" aria-hidden="true">⬆︎</span> (en bas, ou en haut sur iPad).</li>'
    + '<li>Choisissez <b>Sur l’écran d’accueil</b> (faites défiler la liste si besoin).</li><li>Touchez <b>Ajouter</b>. L’icône MABOTIK apparaît comme une application.</li></ol>'
    + '<button type="button" class="btn">J’ai compris</button>';
  d.querySelector('button').addEventListener('click', () => { localStorage.setItem('astuceIosVue', '1'); d.remove(); });
  document.body.append(d);
}
setTimeout(() => astuceIos(false), 4000);
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });
addEventListener('beforeunload', (e) => { if (S.uid && S.sale && S.etat !== 'hors') { Y.envoyer().catch(() => {}); } });

dessiner(); T.chargerConfig().finally(() => { if (etat === 'dehors' || etat === 'pret') dessiner(); }); N.surCompte(demarrer);
if ('serviceWorker' in navigator && !EMULATEUR) navigator.serviceWorker.register('sw.js').catch(() => {});

// Identifiants publics du projet Firebase (ce ne sont pas des secrets : la sécurité vient des règles du serveur).
const essai = ["localhost", "127.0.0.1"].includes(location.hostname);
/** Sur cet ordinateur : faux serveur d'essai, jamais le vrai. */
export const EMULATEUR = essai;
export const CONFIG = { apiKey: essai ? "essai" : "AIzaSyCIxHakQnvhxyrnzwHyonmJ2BCY1de1IJ0", authDomain: "mabotik.firebaseapp.com", projectId: essai ? "demo-mabotik" : "mabotik" };
export const VERSION_WEB = "web 1.0.0";
export const WHATSAPP_AIDE = "22791653131";
/** Bouton Google : à passer à true quand le site est ajouté aux « domaines autorisés » dans la console Firebase. */
export const GOOGLE = false;

/**
 * Assemble le dossier embarqué dans l'APK à partir de ../public.
 *
 * Les pages voyagent dans l'application plutôt que d'être téléchargées au
 * premier lancement : sur un téléphone neuf, dans une zone sans réseau,
 * l'application s'ouvre quand même. C'est la différence avec un simple
 * raccourci vers le site, qui a besoin d'une connexion pour sa première
 * ouverture — précisément ce qu'on ne peut pas garantir ici.
 *
 * Les appels à l'API, eux, partent vers Railway comme depuis le navigateur.
 */
const fs = require('fs');
const path = require('path');

const RACINE = path.resolve(__dirname, '..');
const SOURCE = path.resolve(RACINE, '..', 'public');
const CIBLE = path.join(RACINE, 'www');

// Fichiers qui n'ont pas leur place dans l'application.
//
//   service-worker.js : son rôle est de mettre en cache des pages
//     téléchargées. Ici elles sont déjà sur l'appareil, et il proposerait des
//     « mises à jour » de fichiers qui ne changent qu'avec une nouvelle
//     version de l'application.
//   index.html : la page vitrine du site. L'application n'en a pas besoin et
//     la remplace par un aiguillage vers la connexion ou le tableau de bord.
const EXCLUS = new Set(['service-worker.js', 'index.html']);

function copier(depuis, vers) {
  fs.mkdirSync(vers, { recursive: true });
  for (const entree of fs.readdirSync(depuis, { withFileTypes: true })) {
    if (EXCLUS.has(entree.name)) continue;
    const a = path.join(depuis, entree.name);
    const b = path.join(vers, entree.name);
    if (entree.isDirectory()) copier(a, b);
    else fs.copyFileSync(a, b);
  }
}

const AIGUILLAGE = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>PayLoop</title>
  <style>
    html, body { margin: 0; height: 100%; background: #0f2b46; }
  </style>
</head>
<body>
  <script>
    // Aiguillage d'ouverture : on évite d'afficher le tableau de bord pour le
    // voir aussitôt rebondir vers la connexion. L'écran reste au bleu de la
    // marque pendant le temps de la bascule, qui est imperceptible.
    (function () {
      var connecte = false;
      try { connecte = !!localStorage.getItem('token'); } catch (e) { connecte = false; }
      location.replace(connecte ? 'dashboard.html' : 'login.html');
    })();
  </script>
</body>
</html>
`;

if (!fs.existsSync(SOURCE)) {
  console.error('Dossier introuvable : ' + SOURCE);
  process.exit(1);
}

fs.rmSync(CIBLE, { recursive: true, force: true });
copier(SOURCE, CIBLE);
fs.writeFileSync(path.join(CIBLE, 'index.html'), AIGUILLAGE);

const compter = (dossier) => fs.readdirSync(dossier, { withFileTypes: true })
  .reduce((n, e) => n + (e.isDirectory() ? compter(path.join(dossier, e.name)) : 1), 0);

console.log('www assemblé : ' + compter(CIBLE) + ' fichiers depuis ' + SOURCE);

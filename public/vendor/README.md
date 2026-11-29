# Bibliothèques hébergées localement

Ces fichiers étaient chargés depuis des CDN (cdn.tailwindcss.com, unpkg,
jsdelivr, cdnjs). Le Service Worker ignore volontairement tout ce qui ne vient
pas du domaine : ils n'étaient donc jamais mis en cache, et hors connexion le
tableau de bord s'ouvrait **sans style** — exactement au moment où l'outil doit
inspirer confiance. Ils ne pouvaient pas non plus voyager dans l'APK Android.

| fichier             | origine                | version |
|---------------------|------------------------|---------|
| tailwind.css        | tailwindcss (npm)      | 3.4.17  |
| lucide.js           | lucide (npm)           | 0.544.0 |
| chart.umd.js        | chart.js (npm)         | 4.4.7   |
| jspdf.umd.min.js    | jspdf (npm)            | 2.5.1   |
| xlsx.full.min.js    | xlsx (npm)             | 0.18.5  |

`tailwind.css` n'est pas le script du CDN : c'est une vraie feuille de styles,
compilée en relevant les classes employées dans les pages — 23 Ko au lieu des
400 Ko du compilateur embarqué, et plus rien à compiler dans le navigateur.

## Thème « Registre »

`tailwind.config.js`, à côté de ce fichier, porte le thème : palette d'encre,
aucun arrondi, ombres redessinées en filets, IBM Plex Sans et IBM Plex Mono.
Les pages gardent exactement les mêmes classes utilitaires — c'est ce qu'elles
dessinent qui change. Changer de thème se fait donc ici, pas dans 258 Ko de
HTML.

`registre.css` ne traite que ce que la feuille ne peut pas couvrir : la barre
latérale, dont la couleur était écrite dans le balisage, et quelques styles de
page.

## La régénérer après avoir ajouté des classes

    npm install -D tailwindcss@3.4.17
    npx tailwindcss -c public/vendor/tailwind.config.js \
                    -i public/vendor/entree.css \
                    -o public/vendor/tailwind.css --minify

Une classe écrite en assemblant des morceaux (`'text-' + couleur`) n'est pas
vue par l'analyseur et manquerait à la feuille. Les classes doivent rester
écrites en toutes lettres, y compris dans les gabarits de chaîne.

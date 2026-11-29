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

## La régénérer après avoir ajouté des classes

    npm install -D tailwindcss@3.4.17
    npx tailwindcss -i entree.css -o public/vendor/tailwind.css --minify

avec `entree.css` contenant les trois directives `@tailwind`, et un
`tailwind.config.js` dont `content` pointe vers `public/*.html` et `public/*.js`.

Une classe écrite en assemblant des morceaux (`'text-' + couleur`) n'est pas
vue par l'analyseur et manquerait à la feuille. Les classes doivent rester
écrites en toutes lettres, y compris dans les gabarits de chaîne.

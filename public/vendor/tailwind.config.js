/**
 * Thème « Registre » — le livre de comptes.
 *
 * Les classes utilitaires restent les mêmes dans les pages : c'est ce qu'elles
 * dessinent qui change. Aucun balisage à reprendre sur 258 Ko de HTML, et le
 * jour où le thème évolue, il évolue ici.
 *
 * Trois partis pris : aucun arrondi ni aucune ombre — ce sont des filets qui
 * séparent, comme sur un relevé ; des neutres légèrement chauds plutôt que le
 * gris bleuté par défaut ; et le bleu d'action remplacé par l'encre, pour que
 * le vert reste réservé à ce qui est soldé.
 */
const ENCRE = {
  50:'#f7f7f5', 100:'#f0f0ed', 200:'#ebebe8', 300:'#d8d8d3',
  400:'#a6aaa8', 500:'#777e85', 600:'#5b6269', 700:'#444a50',
  800:'#2a2f34', 900:'#14181c', 950:'#0b0e11'
};

module.exports = {
  // Chemins relatifs à ce fichier : la configuration doit se recompiler
  // depuis n'importe quelle machine. Elle contenait des chemins absolus d'une
  // seule, si bien qu'une recompilation ailleurs n'aurait trouvé aucun
  // fichier et produit une feuille vide.
  //
  // Les chemins se résolvent depuis le dossier où la commande est lancée,
  // et non depuis ce fichier : la recompilation se fait donc depuis
  // « public ». Ils étaient auparavant absolus et propres à une seule
  // machine — une recompilation ailleurs n'aurait trouvé aucun fichier et
  // produit une feuille vide.
  //
  // À relancer après toute modification du balisage, sinon les classes
  // ajoutées depuis n'existent pas dans la feuille et ne dessinent rien.
  // Depuis le dossier public :
  //   npx tailwindcss@3.4.17 -c vendor/tailwind.config.js -i vendor/entree.css -o vendor/tailwind.css --minify
  content: [
    './*.html',
    './*.js'
  ],
  theme: {
    extend: {},
    fontFamily: {
      sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      serif: ['"IBM Plex Sans"', 'serif']
    },
    borderRadius: {
      none:'0', sm:'0', DEFAULT:'0', md:'0', lg:'0', xl:'0',
      '2xl':'0', '3xl':'0',
      // Les vrais cercles restent ronds : pastilles d'état, avatar.
      full:'9999px'
    },
    // L'élévation devient un filet. Dans le balisage, une carte se signale par
    // une classe d'ombre : plutôt que de les annuler — ce qui aurait fait
    // disparaître les cartes sur un fond blanc —, on les redessine en trait.
    // Le filet est intérieur, pour se confondre avec la bordure des blocs qui
    // en ont déjà une au lieu de doubler le trait.
    boxShadow: {
      none:'none',
      sm:'inset 0 0 0 1px #ebebe8',
      DEFAULT:'inset 0 0 0 1px #ebebe8',
      md:'inset 0 0 0 1px #ebebe8',
      lg:'inset 0 0 0 1px #ebebe8',
      xl:'inset 0 0 0 1px #d8d8d3',
      '2xl':'inset 0 0 0 1px #d8d8d3',
      inner:'none'
    },
    colors: {
      transparent:'transparent', current:'currentColor', inherit:'inherit',
      white:'#ffffff', black:'#000000',
      gray: ENCRE, slate: ENCRE, zinc: ENCRE, neutral: ENCRE, stone: ENCRE,
      // L'action prend la couleur de l'encre. Un bouton bleu vif dans un
      // registre comptable sonne faux, et surtout il entrait en concurrence
      // avec le vert, qui doit rester le signal « c'est réglé ».
      blue: { 50:'#f4f5f6', 100:'#e9eaec', 200:'#d6d8db', 300:'#b0b5ba',
              400:'#6b7279', 500:'#2a2f34', 600:'#14181c', 700:'#0b0e11',
              800:'#070a0c', 900:'#050708', 950:'#000000' },
      indigo:{ 50:'#f4f5f6', 100:'#e9eaec', 500:'#2a2f34', 600:'#14181c', 700:'#0b0e11' },
      green:{ 50:'#eef7f2', 100:'#d7eee3', 200:'#aedcc7', 300:'#74c3a4',
              400:'#35a87e', 500:'#0f9d6b', 600:'#0b7f56', 700:'#0a6646',
              800:'#0a5139', 900:'#094330', 950:'#04261b' },
      emerald:{ 50:'#eef7f2', 100:'#d7eee3', 500:'#0f9d6b', 600:'#0b7f56', 700:'#0a6646' },
      red:{ 50:'#fdf2f2', 100:'#fbe3e3', 200:'#f6c9ca', 300:'#eda1a3',
            400:'#dc5f62', 500:'#c33237', 600:'#b4232a', 700:'#961c23',
            800:'#7c1a1f', 900:'#681a1e', 950:'#390a0d' },
      rose:{ 50:'#fdf2f2', 100:'#fbe3e3', 500:'#c33237', 600:'#b4232a', 700:'#961c23' },
      amber:{ 50:'#fdf7ec', 100:'#f9ecd2', 200:'#f2d8a5', 300:'#e8bc6e',
              400:'#dd9f3f', 500:'#c98524', 600:'#a8671c', 700:'#8a5a12',
              800:'#704819', 900:'#5e3c18', 950:'#351f0a' },
      yellow:{ 50:'#fdf7ec', 100:'#f9ecd2', 200:'#f2d8a5', 300:'#e8bc6e', 400:'#dd9f3f',
               500:'#c98524', 600:'#a8671c', 700:'#8a5a12', 800:'#704819', 900:'#5e3c18' },
      orange:{ 50:'#fdf4ec', 100:'#f9e6d2', 200:'#f2cda5', 300:'#e8ab6e', 400:'#dd8f3f',
               500:'#c97524', 600:'#a8591c', 700:'#8a4a12', 800:'#703c19', 900:'#5e3318' },
      purple:{ 50:'#f4f5f6', 100:'#e9eaec', 500:'#2a2f34', 600:'#14181c', 700:'#0b0e11' },
      teal:{ 50:'#eef7f2', 100:'#d7eee3', 500:'#0f9d6b', 600:'#0b7f56' }
    }
  },
  plugins: []
};

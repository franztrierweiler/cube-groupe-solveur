// Tableau de l'écran d'accueil.
// Date du jour écrite à la craie, comme en haut d'un tableau d'école.
function writeDate(el) {
  const d = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  el.textContent = d.charAt(0).toUpperCase() + d.slice(1);
}

export function drawStickers() {
  writeDate(document.getElementById('craie-date'));
}

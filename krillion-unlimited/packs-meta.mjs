// Themed packs: display names, landing paths, ranks paths, icons and dive-number ranges.
// Shared by the Worker (src/packs-meta.mjs re-exports it) and the browser (share cards, ranks).
// Pack dive numbers live above Unlimited's (base + 1, base + 2, ...), so runs, reviews and
// quality fixes reuse everything Unlimited dives already have.
export const PACKS = {
  geography: { name: 'Geography', base: 1000, path: './krillion-geography.html', ranks: './ranks-geography.html', icon: './assets/pxi-globe.svg', accent: '#4de3ff' },
  sports: { name: 'Sports', base: 2000, path: './krillion-sports.html', ranks: './ranks-sports.html', icon: './assets/pxi-trophy.svg', accent: '#ffd166' },
  nba: { name: 'NBA', base: 3000, path: './krillion-nba.html', ranks: './ranks-nba.html', icon: './assets/pxi-basketball.svg', accent: '#ff9a3c' },
  pokemon: { name: 'Pokémon', base: 4000, path: './krillion-pokemon.html', ranks: './ranks-pokemon.html', icon: './assets/pxi-creature.svg', accent: '#ff5d8f' },
  soccer: { name: 'Soccer', base: 6000, path: './krillion-soccer.html', ranks: './ranks-soccer.html', icon: './assets/pxi-soccerball.svg', accent: '#7ee787' },
  nfl: { name: 'NFL', base: 7000, path: './krillion-nfl.html', ranks: './ranks-nfl.html', icon: './assets/pxi-football.svg', accent: '#c58b5a' },
  history: { name: 'History', base: 8000, path: './krillion-history.html', ranks: './ranks-history.html', icon: './assets/pxi-scroll.svg', accent: '#e8c27a' },
  music: { name: 'Music', base: 9000, path: './krillion-music.html', ranks: './ranks-music.html', icon: './assets/pxi-note.svg', accent: '#5ee0c8' },
  games: { name: 'Games', base: 10000, path: './krillion-games.html', ranks: './ranks-games.html', icon: './assets/pxi-gamepad.svg', accent: '#9be564' },
  space: { name: 'Space', base: 11000, path: './krillion-space.html', ranks: './ranks-space.html', icon: './assets/pxi-planet.svg', accent: '#8fb8ff' },
  anime: { name: 'Anime', base: 12000, path: './krillion-anime.html', ranks: './ranks-anime.html', icon: './assets/pxi-blossom.svg', accent: '#ff7ab6' },
  movies: { name: 'Movies', base: 5000, path: './krillion-movies.html', ranks: './ranks-movies.html', icon: './assets/pxi-film.svg', accent: '#b9a2ff' },
};
export const PACK_IDS = Object.keys(PACKS);
export const THEMES_PATH = './krillion-themes.html';
export const packOf = no => Object.entries(PACKS).find(([, p]) => no > p.base && no <= p.base + 999)?.[0] || null;
export const localNo = no => { const k = packOf(no); return k ? no - PACKS[k].base : no; };

import type { ProjectItem } from '../types';

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const CATEGORY_GAME_REGEX =
  /\b(jogo|jogos|game|games|gaming|bet|bets|aposta|apostas|cassino|casino|slot|slots|arcade|esport|poker|roleta|crash)\b/;

const TITLE_OR_URL_GAME_REGEX =
  /\b(jogo|jogos|game|games|gaming|bet|bets|aposta|apostas|cassino|casino|slot|slots|poker|roleta|crash|fortune|tigrinho|arcade|bingo|aviator|mines)\b|\b(?:bet(?:ano|365|7k|fair|nacional|sul|esporte|[0-9]+)|(?:super|estrela|sporting|blaze|pix|vai|casa|jogo\s*da\s*)bet)\b/i;

const HOSTNAME_GAME_REGEX =
  /(jogo|game|games|bet|bets|aposta|cassino|casino|arcade|play|tigrinho|fortune|slot|poker|roleta)/i;

const DESC_GAME_REGEX =
  /\b(jogo|jogos|game|games|gaming|casa de aposta|apostas esportivas|cassino|casino|bet)\b/;

export function isGameProjectEntry(project: ProjectItem): boolean {
  const category = normalizeText(project.category || '');
  const title = normalizeText(project.title || '');
  const url = normalizeText(project.url || '');
  const desc = normalizeText(project.description || '');

  if (CATEGORY_GAME_REGEX.test(category)) return true;
  if (TITLE_OR_URL_GAME_REGEX.test(title)) return true;

  try {
    const hostname = new URL(url).hostname;
    if (HOSTNAME_GAME_REGEX.test(hostname)) {
      return true;
    }
  } catch {
    if (TITLE_OR_URL_GAME_REGEX.test(url)) return true;
  }

  return DESC_GAME_REGEX.test(desc);
}

export function isGameProject(project: ProjectItem): boolean {
  return Boolean(project.visible) && isGameProjectEntry(project);
}

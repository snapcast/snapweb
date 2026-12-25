import { config, type Lang } from './config';

let lang: Lang = config.lang;

/// Returns the German or the English text
export const L = (de: string, en: string) => lang === 'de' ? de : en;

export function setLang(value: Lang) {
  lang = value;
  config.lang = value;
  document.documentElement.lang = value;
}

document.documentElement.lang = lang;

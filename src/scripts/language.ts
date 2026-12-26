import { getLanguage, languageChange, translate, type MessageArgs } from '../lib/i18n';

export function updateLanguage() {
  const language = getLanguage();
  for (const el of document.querySelectorAll<HTMLElement>(
    '[data-i18n], [data-i18n-label], [data-i18n-title], [data-i18n-placeholder]',
  )) {
    const { i18n, i18nArgs, i18nLabel, i18nTitle, i18nPlaceholder } = el.dataset;
    const args: MessageArgs | undefined = i18nArgs ? JSON.parse(i18nArgs) : undefined;
    if (i18n) {
      const text = translate(language, i18n, args);
      if (el.textContent !== text) el.textContent = text;
    }
    if (i18nLabel) el.setAttribute('aria-label', translate(language, i18nLabel, args));
    if (i18nPlaceholder) el.setAttribute('placeholder', translate(language, i18nPlaceholder, args));
    if (i18nTitle) el.title = translate(language, i18nTitle, args);
  }
  const {
    titleSource,
    titlePrefix = '',
    titleSuffix = '',
    titleArgs,
  } = document.querySelector<HTMLElement>('[data-page-shell]')?.dataset ?? {};
  if (titleSource) {
    document.title =
      titlePrefix + translate(language, titleSource, titleArgs ? JSON.parse(titleArgs) : undefined) + titleSuffix;
  }
}

document.addEventListener(languageChange, updateLanguage);

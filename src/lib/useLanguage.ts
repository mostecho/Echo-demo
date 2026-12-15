import { useSyncExternalStore } from 'react';
import { siteConfig } from '../config';
import { defaultLanguage, getLanguage, languageChange, translate, type MessageArgs } from './i18n';

const getServerLanguage = () => defaultLanguage(siteConfig.lang);

function subscribe(callback: () => void) {
  document.addEventListener(languageChange, callback);
  return () => document.removeEventListener(languageChange, callback);
}

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, getLanguage, getServerLanguage);
  return (source: string, args?: MessageArgs) => translate(language, source, args);
}

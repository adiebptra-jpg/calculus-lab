// Translation helpers. A "message" is either a key with parameters
// ({key, params}) or a raw English text from the engine ({core: text}).
// Parameters may themselves be messages; they are translated recursively.
import {messages, LANGUAGES, DEFAULT_LANGUAGE} from './messages.js';
import {coreMessage} from './core-messages.js';

export {LANGUAGES, DEFAULT_LANGUAGE};

/** Message helpers used by the controllers. */
export const msg = (key, params = {}) => ({key, params});
export const fromCore = (error) => ({core: error instanceof Error ? error.message : String(error)});

export function createTranslator(language) {
  const lang = LANGUAGES.includes(language) ? language : DEFAULT_LANGUAGE;
  const table = messages[lang];

  function t(input, params = {}) {
    if (input === null || input === undefined) return '';
    if (typeof input === 'string') return format(table[input] ?? messages.en[input] ?? input, params);
    if (input.core !== undefined) {
      const {key, params: p} = coreMessage(input.core);
      return t(key, p);
    }
    return t(input.key, input.params ?? {});
  }

  function format(template, params) {
    return template.replace(/\{(\w+)\}/g, (whole, name) => {
      if (!(name in params)) return whole;
      const value = params[name];
      return value !== null && typeof value === 'object' ? t(value) : String(value);
    });
  }

  return {language: lang, t};
}

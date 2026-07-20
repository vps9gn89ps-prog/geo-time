import sv from './dictionaries/sv.json'
import en from './dictionaries/en.json'

export type Locale = 'sv' | 'en'

const dictionaries = {
  sv,
  en,
}

// Simple dot-notation getter (e.g. "admin.dashboard.title")
export function getTranslation(locale: Locale, key: string): string {
  const dict = dictionaries[locale] || dictionaries['sv']
  const keys = key.split('.')
  let value: any = dict

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k]
    } else {
      console.warn(`Missing translation key: ${key} for locale: ${locale}`)
      return key
    }
  }
  return value as string
}

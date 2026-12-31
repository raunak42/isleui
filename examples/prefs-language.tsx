'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Language, PrefsLanguage, type Region } from '../components/prefs-language'

/* Sample content. The people and companies are made up. */
const languages: Language[] = [
  { code: 'en', name: 'English', english: 'English', label: 'Reminder', sentence: 'Water the seedlings before it gets hot.' },
  { code: 'es', name: 'Español', english: 'Spanish', label: 'Recordatorio', sentence: 'Riega los plantones antes de que haga calor.' },
  { code: 'fr', name: 'Français', english: 'French', label: 'Rappel', sentence: 'Arrose les semis avant qu’il fasse chaud.' },
  { code: 'de', name: 'Deutsch', english: 'German', label: 'Erinnerung', sentence: 'Gieß die Setzlinge, bevor es heiß wird.' },
  { code: 'pt', name: 'Português', english: 'Portuguese', label: 'Lembrete', sentence: 'Regue as mudas antes que esquente.' },
  { code: 'ja', name: '日本語', english: 'Japanese', label: 'リマインダー', sentence: '暑くなる前に、苗に水をやる。' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', label: 'रिमाइंडर', sentence: 'धूप तेज़ होने से पहले पौधों को पानी दें।' },
  { code: 'ar', name: 'العربية', english: 'Arabic', label: 'تذكير', sentence: 'اسقِ الشتلات قبل أن يشتد الحر.' },
]

const regions: Region[] = [
  { code: 'US', name: 'United States', weekStart: 0, temperature: 'fahrenheit' },
  { code: 'GB', name: 'United Kingdom', weekStart: 1, temperature: 'celsius' },
  { code: 'DE', name: 'Germany', weekStart: 1, temperature: 'celsius' },
  { code: 'FR', name: 'France', weekStart: 1, temperature: 'celsius' },
  { code: 'ES', name: 'Spain', weekStart: 1, temperature: 'celsius' },
  { code: 'BR', name: 'Brazil', weekStart: 0, temperature: 'celsius' },
  { code: 'JP', name: 'Japan', weekStart: 0, temperature: 'celsius' },
  { code: 'IN', name: 'India', weekStart: 0, temperature: 'celsius' },
  { code: 'EG', name: 'Egypt', weekStart: 6, temperature: 'celsius' },
]

export const Demo = () => (
  <PrefsLanguage languages={languages} regions={regions} language="en" region="US" when={new Date(2027, 3, 15, 7, 30)} number={1234567.8} celsius={24} />
)

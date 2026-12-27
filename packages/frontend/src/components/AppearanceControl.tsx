import { useSyncExternalStore } from 'react';
import { UI_TEXT, type Language } from '../i18n';
import './appearance.css';

type Preference = 'system' | 'light' | 'dark';
declare global {
  interface Window {
    calendarAppearance: {
      getPreference(): Preference;
      setPreference(value: Preference): void;
      subscribe(notify: () => void): () => void;
    };
  }
}

export function AppearanceControl({ language }: { language: Language }) {
  const { subscribe, getPreference, setPreference } = window.calendarAppearance;
  const value = useSyncExternalStore(subscribe, getPreference);
  const text = UI_TEXT[language];
  return <label className="appearance-control"><span>{text.theme}:</span>
    <select value={value} onChange={(event) => {
      const next = event.currentTarget.value;
      if (next === 'system' || next === 'light' || next === 'dark') setPreference(next);
    }}>
      <option value="system">{text.system}</option>
      <option value="light">{text.light}</option>
      <option value="dark">{text.dark}</option>
    </select>
  </label>;
}

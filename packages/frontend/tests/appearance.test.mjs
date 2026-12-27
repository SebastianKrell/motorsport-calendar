import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const script = readFileSync(new URL('../public/appearance.js', import.meta.url), 'utf8');

function openPage(saved) {
  const preferences = new Map(saved ? [['theme', saved]] : []);
  const media = Object.assign(new EventTarget(), { matches: true });
  const root = { dataset: { theme: '' }, style: { colorScheme: '' } };
  const window = Object.assign(new EventTarget(), { matchMedia: () => media });
  const localStorage = { getItem: (key) => preferences.get(key) ?? null, setItem: preferences.set.bind(preferences) };
  const appearance = runInNewContext(`${script}\nwindow.calendarAppearance`, {
    document: { documentElement: root }, window, localStorage,
  });
  function changeOS(dark) {
    media.matches = dark;
    media.dispatchEvent(new Event('change'));
  }
  return { appearance, root, preferences, changeOS, window, localStorage };
}

it('applies System before mounting and follows OS changes without saving an explicit choice', () => {
  const { appearance, root, preferences, changeOS } = openPage();
  expect([appearance.getPreference(), root.dataset.theme, root.style.colorScheme]).toEqual(['system', 'dark', 'dark']);
  changeOS(false);
  expect(root.dataset.theme).toBe('light');
  expect(preferences.has('theme')).toBe(false);
});

it('honours legacy explicit preferences and persists a switch back to System', () => {
  const { appearance, root, preferences, changeOS } = openPage('light');
  expect([appearance.getPreference(), root.dataset.theme]).toEqual(['light', 'light']);
  appearance.setPreference('dark');
  changeOS(false);
  expect(root.dataset.theme).toBe('dark');
  expect(preferences.get('theme')).toBe('dark');
  appearance.setPreference('system');
  expect(preferences.get('theme')).toBe('system');
  expect(root.dataset.theme).toBe('light');
  changeOS(true);
  expect(root.dataset.theme).toBe('dark');
});

it('updates a mounted control when another page changes or clears the stored preference', () => {
  const { appearance, window, preferences, localStorage, root } = openPage('dark');
  const notify = vi.fn();
  const unsubscribe = appearance.subscribe(notify);
  preferences.set('theme', 'light');
  window.dispatchEvent(Object.assign(new Event('storage'), { key: 'theme', storageArea: localStorage }));
  expect(notify).toHaveBeenCalledOnce();
  expect(appearance.getPreference()).toBe('light');
  unsubscribe();
  preferences.clear();
  window.dispatchEvent(Object.assign(new Event('storage'), { key: null, storageArea: localStorage }));
  expect(notify).toHaveBeenCalledOnce();
  expect([appearance.getPreference(), root.dataset.theme]).toEqual(['system', 'dark']);
});

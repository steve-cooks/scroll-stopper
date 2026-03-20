const STORAGE_KEY = 'scrollStopperState';
const SETTINGS_KEY = 'scrollStopperSettings';

interface StorageState {
  forYouCount: number;
  followingCount: number;
  lastResetTimestamp: number;
  bonusUsed: boolean;
}

interface Settings {
  limit: number;
  resetInterval: number;
  forYouEnabled: boolean;
  followingEnabled: boolean;
  enabled: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  limit: 10,
  resetInterval: 4 * 60 * 60 * 1000,
  forYouEnabled: true,
  followingEnabled: true,
  enabled: true,
};

async function updateBadge(): Promise<void> {
  const result = await chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY]);
  const state = result[STORAGE_KEY] as StorageState | undefined;
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(result[SETTINGS_KEY] as Partial<Settings> | undefined),
  };

  if (!settings.enabled) {
    await chrome.action.setBadgeText({ text: '' });
    return;
  }

  if (!state) {
    await chrome.action.setBadgeText({ text: String(settings.limit) });
    await chrome.action.setBadgeBackgroundColor({ color: '#1D9BF0' });
    return;
  }

  if (Date.now() - state.lastResetTimestamp > settings.resetInterval) {
    await chrome.action.setBadgeText({ text: String(settings.limit) });
    await chrome.action.setBadgeBackgroundColor({ color: '#1D9BF0' });
    return;
  }

  const effectiveLimit = settings.limit + (state.bonusUsed ? 5 : 0);
  const maxCount = Math.max(state.forYouCount, state.followingCount);
  const remaining = Math.max(0, effectiveLimit - maxCount);

  if (remaining === 0) {
    await chrome.action.setBadgeText({ text: '0' });
    await chrome.action.setBadgeBackgroundColor({ color: '#F4212E' });
    return;
  }

  await chrome.action.setBadgeText({ text: String(remaining) });
  await chrome.action.setBadgeBackgroundColor({ color: '#1D9BF0' });
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') {
    return;
  }

  if (changes[STORAGE_KEY] || changes[SETTINGS_KEY]) {
    void updateBadge();
  }
});

chrome.runtime.onInstalled.addListener(() => {
  void updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  void updateBadge();
});

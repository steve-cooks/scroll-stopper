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

const STATE_KEY = 'scrollStopperState';
const SETTINGS_KEY = 'scrollStopperSettings';
const DEFAULT_STATE: StorageState = {
  forYouCount: 0,
  followingCount: 0,
  lastResetTimestamp: Date.now(),
  bonusUsed: false,
};
const DEFAULT_SETTINGS: Settings = {
  limit: 10,
  resetInterval: 14400000,
  forYouEnabled: true,
  followingEnabled: true,
  enabled: true,
};

let currentState: StorageState = { ...DEFAULT_STATE };
let currentSettings: Settings = { ...DEFAULT_SETTINGS };
let countdownIntervalId: number | null = null;

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`Missing popup element: ${id}`);
  }

  return element as T;
}

function formatTimeRemaining(ms: number): string {
  if (ms <= 0) {
    return 'Resets now';
  }

  const totalMinutes = Math.ceil(ms / (60 * 1000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `Resets in ${minutes}m`;
  }

  if (minutes === 0) {
    return `Resets in ${hours}h`;
  }

  return `Resets in ${hours}h ${minutes}m`;
}

function renderStatus(): void {
  getElement<HTMLDivElement>('status').textContent =
    `For You: ${currentState.forYouCount}/${currentSettings.limit} | ` +
    `Following: ${currentState.followingCount}/${currentSettings.limit}`;
}

function renderCountdown(): void {
  const resetAt = currentState.lastResetTimestamp + currentSettings.resetInterval;
  getElement<HTMLDivElement>('countdown').textContent = formatTimeRemaining(resetAt - Date.now());
}

function updateSettingsDisabledState(): void {
  getElement<HTMLDivElement>('settings').classList.toggle('disabled', !currentSettings.enabled);
}

function renderSettings(): void {
  getElement<HTMLInputElement>('enabled').checked = currentSettings.enabled;
  getElement<HTMLInputElement>('limit').value = String(currentSettings.limit);
  getElement<HTMLSpanElement>('limitValue').textContent = String(currentSettings.limit);
  getElement<HTMLSelectElement>('resetInterval').value = String(currentSettings.resetInterval);
  getElement<HTMLInputElement>('forYouEnabled').checked = currentSettings.forYouEnabled;
  getElement<HTMLInputElement>('followingEnabled').checked = currentSettings.followingEnabled;
  updateSettingsDisabledState();
}

function render(): void {
  renderSettings();
  renderStatus();
  renderCountdown();
}

async function loadStorage(): Promise<void> {
  const result = await chrome.storage.local.get([STATE_KEY, SETTINGS_KEY]);

  currentState = {
    ...DEFAULT_STATE,
    ...(result[STATE_KEY] as Partial<StorageState> | undefined),
  };
  currentSettings = {
    ...DEFAULT_SETTINGS,
    ...(result[SETTINGS_KEY] as Partial<Settings> | undefined),
  };
}

async function saveSettings(): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_KEY]: currentSettings });
  renderStatus();
  renderCountdown();
}

function readSettingsFromInputs(): Settings {
  return {
    enabled: getElement<HTMLInputElement>('enabled').checked,
    limit: Number(getElement<HTMLInputElement>('limit').value),
    resetInterval: Number(getElement<HTMLSelectElement>('resetInterval').value),
    forYouEnabled: getElement<HTMLInputElement>('forYouEnabled').checked,
    followingEnabled: getElement<HTMLInputElement>('followingEnabled').checked,
  };
}

function bindControls(): void {
  const limitInput = getElement<HTMLInputElement>('limit');
  const resetSelect = getElement<HTMLSelectElement>('resetInterval');
  const enabledInput = getElement<HTMLInputElement>('enabled');
  const forYouInput = getElement<HTMLInputElement>('forYouEnabled');
  const followingInput = getElement<HTMLInputElement>('followingEnabled');
  const resetButton = getElement<HTMLButtonElement>('resetNow');

  const saveFromInputs = async (): Promise<void> => {
    currentSettings = readSettingsFromInputs();
    getElement<HTMLSpanElement>('limitValue').textContent = String(currentSettings.limit);
    updateSettingsDisabledState();
    await saveSettings();
  };

  limitInput.addEventListener('input', () => {
    getElement<HTMLSpanElement>('limitValue').textContent = limitInput.value;
  });

  limitInput.addEventListener('change', () => {
    void saveFromInputs();
  });
  resetSelect.addEventListener('change', () => {
    void saveFromInputs();
  });
  enabledInput.addEventListener('change', () => {
    void saveFromInputs();
  });
  forYouInput.addEventListener('change', () => {
    void saveFromInputs();
  });
  followingInput.addEventListener('change', () => {
    void saveFromInputs();
  });

  resetButton.addEventListener('click', async () => {
    currentState = {
      forYouCount: 0,
      followingCount: 0,
      lastResetTimestamp: Date.now(),
      bonusUsed: false,
    };
    await chrome.storage.local.set({ [STATE_KEY]: currentState });
    render();
  });
}

function startCountdown(): void {
  renderCountdown();

  if (countdownIntervalId !== null) {
    window.clearInterval(countdownIntervalId);
  }

  countdownIntervalId = window.setInterval(() => {
    renderCountdown();
  }, 30000);
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadStorage();
  render();
  bindControls();
  startCountdown();
});

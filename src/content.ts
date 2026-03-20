console.log('Scroll Stopper active');

type TimelineTab = 'forYou' | 'following';

const HOME_PATHS = new Set(['/', '/home']);
const TWEET_SELECTOR = "article[data-testid='tweet']";
const ACTIVE_TAB_SELECTOR =
  '[data-testid="ScrollSnap-List"] [role="tab"][aria-selected="true"]';
const PRIMARY_COLUMN_SELECTOR = "div[data-testid='primaryColumn']";
const OVERLAY_ID = 'scroll-stopper-overlay';
const DEFAULT_TWEET_LIMIT = 10;
const EXTRA_TWEETS = 5;
const OVERLAY_Z_INDEX = '99999';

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

const STORAGE_KEY = 'scrollStopperState';
const SETTINGS_KEY = 'scrollStopperSettings';
const DEFAULT_SETTINGS: Settings = {
  limit: 10,
  resetInterval: 4 * 60 * 60 * 1000,
  forYouEnabled: true,
  followingEnabled: true,
  enabled: true,
};
let saveTimeoutId: number | null = null;

const seenTweetsByTab: Record<TimelineTab, WeakSet<Element>> = {
  forYou: new WeakSet<Element>(),
  following: new WeakSet<Element>(),
};

let forYouCount = 0;
let followingCount = 0;
let activeTab: TimelineTab | null = null;
let currentLimit = DEFAULT_TWEET_LIMIT;
let hasUsedExtraTweets = false;
let resetStartTime = Date.now();
let countdownIntervalId: number | null = null;
let resizeListenersAttached = false;
let RESET_WINDOW_MS = 4 * 60 * 60 * 1000;
let settings: Settings = { ...DEFAULT_SETTINGS };

function isOnHomeTimeline(): boolean {
  return HOME_PATHS.has(window.location.pathname);
}

function getActiveTimelineTab(): TimelineTab | null {
  if (!isOnHomeTimeline()) {
    return null;
  }

  const activeTabElement = document.querySelector(ACTIVE_TAB_SELECTOR);
  const activeTabLabel = activeTabElement?.textContent
    ?.replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (!activeTabLabel) {
    return null;
  }

  if (activeTabLabel.includes('for you')) {
    return 'forYou';
  }

  if (activeTabLabel.includes('following')) {
    return 'following';
  }

  return null;
}

function incrementTabCount(tab: TimelineTab): void {
  if (tab === 'forYou') {
    forYouCount += 1;
    return;
  }

  followingCount += 1;
}

function logCounts(): void {
  console.log(`For You: ${forYouCount} tweets | Following: ${followingCount} tweets`);
}

function isTabEnabled(tab: TimelineTab): boolean {
  if (tab === 'forYou') {
    return settings.forYouEnabled;
  }

  return settings.followingEnabled;
}

function applySettings(nextSettings?: Partial<Settings>): void {
  settings = {
    ...DEFAULT_SETTINGS,
    ...nextSettings,
  };
  RESET_WINDOW_MS = settings.resetInterval;
  currentLimit = settings.limit + (hasUsedExtraTweets ? EXTRA_TWEETS : 0);
}

function getTimeRemainingMs(): number {
  return Math.max(0, resetStartTime + RESET_WINDOW_MS - Date.now());
}

function formatTimeRemaining(): string {
  const totalMinutes = Math.ceil(getTimeRemainingMs() / (60 * 1000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours} hours ${minutes} minutes`;
}

function resetCountsForNewWindow(): void {
  resetStartTime = Date.now();
  currentLimit = settings.limit;
  hasUsedExtraTweets = false;
  forYouCount = 0;
  followingCount = 0;
  seenTweetsByTab.forYou = new WeakSet<Element>();
  seenTweetsByTab.following = new WeakSet<Element>();
  console.log('Scroll Stopper reset window started');
  logCounts();
  saveState();
}

function saveState(): void {
  const state: StorageState = {
    forYouCount,
    followingCount,
    lastResetTimestamp: resetStartTime,
    bonusUsed: hasUsedExtraTweets,
  };
  chrome.storage.local.set({ [STORAGE_KEY]: state });
}

function debouncedSaveState(): void {
  if (saveTimeoutId !== null) {
    return;
  }
  saveTimeoutId = window.setTimeout(() => {
    saveTimeoutId = null;
    saveState();
  }, 1000);
}

async function loadState(): Promise<void> {
  const result = await chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY]);
  const state = result[STORAGE_KEY] as StorageState | undefined;
  applySettings(result[SETTINGS_KEY] as Partial<Settings> | undefined);

  if (!state) {
    resetStartTime = Date.now();
    currentLimit = settings.limit;
    saveState();
    return;
  }
  if (Date.now() - state.lastResetTimestamp > RESET_WINDOW_MS) {
    resetStartTime = Date.now();
    forYouCount = 0;
    followingCount = 0;
    hasUsedExtraTweets = false;
    currentLimit = settings.limit;
    saveState();
    return;
  }
  forYouCount = state.forYouCount;
  followingCount = state.followingCount;
  resetStartTime = state.lastResetTimestamp;
  hasUsedExtraTweets = state.bonusUsed;
  currentLimit = settings.limit + (hasUsedExtraTweets ? EXTRA_TWEETS : 0);
}

function ensureResetWindowCurrent(): void {
  if (getTimeRemainingMs() > 0) {
    return;
  }

  resetCountsForNewWindow();
}

function isLimitReached(tab: TimelineTab | null = activeTab): boolean {
  if (!tab || !isTabEnabled(tab)) {
    return false;
  }

  if (tab === 'forYou') {
    return forYouCount >= currentLimit;
  }

  return followingCount >= currentLimit;
}

function shouldShowOverlay(): boolean {
  return isOnHomeTimeline() && settings.enabled && activeTab !== null && isLimitReached(activeTab);
}

function getPrimaryColumn(): HTMLElement | null {
  return document.querySelector<HTMLElement>(PRIMARY_COLUMN_SELECTOR);
}

function positionOverlay(): void {
  const overlay = document.getElementById(OVERLAY_ID) as HTMLDivElement | null;
  const primaryColumn = getPrimaryColumn();

  if (!overlay || !primaryColumn || !shouldShowOverlay()) {
    return;
  }

  const rect = primaryColumn.getBoundingClientRect();
  overlay.style.top = `${rect.top}px`;
  overlay.style.left = `${rect.left}px`;
  overlay.style.width = `${rect.width}px`;
  overlay.style.height = `${rect.height}px`;
}

function updateOverlayCountdown(): void {
  const subtitle = document.getElementById(`${OVERLAY_ID}-subtitle`);

  if (!subtitle) {
    return;
  }

  subtitle.textContent = `Your feed resets in ${formatTimeRemaining()}`;
}

function stopCountdownInterval(): void {
  if (countdownIntervalId === null) {
    return;
  }

  window.clearInterval(countdownIntervalId);
  countdownIntervalId = null;
}

function startCountdownInterval(): void {
  if (countdownIntervalId !== null) {
    return;
  }

  countdownIntervalId = window.setInterval(() => {
    ensureResetWindowCurrent();
    syncOverlayState();
  }, 60 * 1000);
}

function removeOverlay(): void {
  document.getElementById(OVERLAY_ID)?.remove();
  stopCountdownInterval();
}

function grantExtraTweets(): void {
  if (hasUsedExtraTweets) {
    return;
  }

  hasUsedExtraTweets = true;
  currentLimit = settings.limit + EXTRA_TWEETS;
  syncOverlayState();
  saveState();
}

function createOverlay(): HTMLDivElement {
  const overlay = document.createElement('div');
  const content = document.createElement('div');
  const title = document.createElement('div');
  const subtitle = document.createElement('div');
  const button = document.createElement('button');

  overlay.id = OVERLAY_ID;
  Object.assign(overlay.style, {
    position: 'fixed',
    zIndex: OVERLAY_Z_INDEX,
    background: 'rgba(0, 0, 0, 0.85)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
    boxSizing: 'border-box',
    opacity: '0',
    transition: 'opacity 300ms ease',
  });

  Object.assign(content.style, {
    maxWidth: '420px',
    textAlign: 'center',
    color: 'rgb(231, 233, 234)',
    fontFamily:
      '"TwitterChirp", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
  });

  title.textContent = `You've seen your ${settings.limit} tweets. Time for a break. ☕`;
  Object.assign(title.style, {
    fontSize: '28px',
    lineHeight: '36px',
    fontWeight: '700',
  });

  subtitle.id = `${OVERLAY_ID}-subtitle`;
  Object.assign(subtitle.style, {
    fontSize: '15px',
    lineHeight: '20px',
    color: 'rgb(113, 118, 123)',
  });

  button.type = 'button';
  button.textContent = 'I need 5 more';
  Object.assign(button.style, {
    background: 'rgba(239, 243, 244, 0.08)',
    color: 'rgb(231, 233, 234)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '9999px',
    padding: '10px 18px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    outline: 'none',
  });
  button.addEventListener('click', grantExtraTweets);

  content.append(title, subtitle);

  if (!hasUsedExtraTweets) {
    content.append(button);
  }

  overlay.append(content);
  updateOverlayCountdown();

  return overlay;
}

function syncOverlayState(): void {
  ensureResetWindowCurrent();

  if (!shouldShowOverlay()) {
    removeOverlay();
    return;
  }

  const primaryColumn = getPrimaryColumn();

  if (!primaryColumn) {
    removeOverlay();
    return;
  }

  let overlay = document.getElementById(OVERLAY_ID) as HTMLDivElement | null;

  if (!overlay) {
    overlay = createOverlay();
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.style.opacity = '1';
      });
    });
  }

  const button = overlay.querySelector('button');

  if (button) {
    button.style.display = hasUsedExtraTweets ? 'none' : 'inline-flex';
  }

  updateOverlayCountdown();
  positionOverlay();
  startCountdownInterval();
}

function preventFeedInteraction(event: Event): void {
  if (!shouldShowOverlay()) {
    return;
  }

  const primaryColumn = getPrimaryColumn();

  if (!primaryColumn || !primaryColumn.contains(event.target as Node)) {
    return;
  }

  if (event.type === 'keydown') {
    const keyboardEvent = event as KeyboardEvent;
    const blockedKeys = new Set([
      'ArrowDown',
      'ArrowUp',
      'PageDown',
      'PageUp',
      'Home',
      'End',
      ' ',
    ]);

    if (!blockedKeys.has(keyboardEvent.key)) {
      return;
    }
  }

  event.preventDefault();
  event.stopPropagation();
}

function attachGlobalListeners(): void {
  if (resizeListenersAttached) {
    return;
  }

  document.addEventListener('wheel', preventFeedInteraction, { passive: false, capture: true });
  document.addEventListener('touchmove', preventFeedInteraction, {
    passive: false,
    capture: true,
  });
  document.addEventListener('keydown', preventFeedInteraction, { capture: true });
  window.addEventListener('resize', positionOverlay);
  window.addEventListener('scroll', positionOverlay, true);
  resizeListenersAttached = true;
}

function countNewTweets(tab: TimelineTab): number {
  if (!settings.enabled || !isTabEnabled(tab) || !isOnHomeTimeline()) {
    return 0;
  }

  const seenTweets = seenTweetsByTab[tab];
  let newTweetCount = 0;

  try {
    const tweets = document.querySelectorAll(TWEET_SELECTOR);

    for (const tweet of tweets) {
      if (seenTweets.has(tweet)) {
        continue;
      }

      seenTweets.add(tweet);

      // Real ads have a 'Promoted' label or specific ad indicator testid
      const isAd = !!tweet.querySelector('[data-testid="tweet-promoted-indicator"]') ||
                   !!tweet.querySelector('[data-testid="promotedIndicator"]') ||
                   (tweet.textContent && /\bPromoted\b/.test(tweet.textContent));
      if (isAd) {
        continue;
      }

      incrementTabCount(tab);
      newTweetCount += 1;
    }
  } catch (error) {
    console.error('Scroll Stopper failed to count tweets', error);
    return 0;
  }

  if (newTweetCount > 0) {
    debouncedSaveState();
  }

  return newTweetCount;
}

function handleTimelineUpdate(): void {
  try {
    ensureResetWindowCurrent();
    const nextActiveTab = getActiveTimelineTab();
    const tabChanged = nextActiveTab !== activeTab;

    activeTab = nextActiveTab;

    if (!activeTab) {
      removeOverlay();
      return;
    }

    const newTweetCount = countNewTweets(activeTab);

    if (tabChanged || newTweetCount > 0) {
      logCounts();
    }

    syncOverlayState();
  } catch (error) {
    console.error('Scroll Stopper timeline update failed', error);
  }
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') {
    return;
  }

  let shouldSync = false;

  if (changes[SETTINGS_KEY]) {
    applySettings(changes[SETTINGS_KEY].newValue as Partial<Settings> | undefined);
    shouldSync = true;
  }

  if (changes[STORAGE_KEY]) {
    const nextState = changes[STORAGE_KEY].newValue as StorageState | undefined;

    if (nextState) {
      forYouCount = nextState.forYouCount;
      followingCount = nextState.followingCount;
      resetStartTime = nextState.lastResetTimestamp;
      hasUsedExtraTweets = nextState.bonusUsed;
      currentLimit = settings.limit + (hasUsedExtraTweets ? EXTRA_TWEETS : 0);
    }

    shouldSync = true;
  }

  if (shouldSync) {
    handleTimelineUpdate();
  }
});

const observer = new MutationObserver(() => {
  try {
    handleTimelineUpdate();
  } catch (error) {
    console.error('Scroll Stopper observer callback failed', error);
  }
});

async function startObserver(): Promise<void> {
  await loadState();
  attachGlobalListeners();
  handleTimelineUpdate();

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

if (document.body) {
  startObserver();
} else {
  window.addEventListener('DOMContentLoaded', startObserver, { once: true });
}

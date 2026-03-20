console.log('Scroll Stopper active');

type TimelineTab = 'forYou' | 'following';

const HOME_PATHS = new Set(['/', '/home']);
const TWEET_SELECTOR = "article[data-testid='tweet']";
const ACTIVE_TAB_SELECTOR =
  '[data-testid="ScrollSnap-List"] [role="tab"][aria-selected="true"]';

const seenTweetsByTab: Record<TimelineTab, WeakSet<Element>> = {
  forYou: new WeakSet<Element>(),
  following: new WeakSet<Element>(),
};

let forYouCount = 0;
let followingCount = 0;
let activeTab: TimelineTab | null = null;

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

function countNewTweets(tab: TimelineTab): number {
  const seenTweets = seenTweetsByTab[tab];
  let newTweetCount = 0;

  for (const tweet of document.querySelectorAll(TWEET_SELECTOR)) {
    if (seenTweets.has(tweet)) {
      continue;
    }

    seenTweets.add(tweet);
    incrementTabCount(tab);
    newTweetCount += 1;
  }

  return newTweetCount;
}

function handleTimelineUpdate(): void {
  const nextActiveTab = getActiveTimelineTab();
  const tabChanged = nextActiveTab !== activeTab;

  activeTab = nextActiveTab;

  if (!activeTab) {
    return;
  }

  const newTweetCount = countNewTweets(activeTab);

  if (tabChanged || newTweetCount > 0) {
    logCounts();
  }
}

const observer = new MutationObserver(() => {
  handleTimelineUpdate();
});

function startObserver(): void {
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

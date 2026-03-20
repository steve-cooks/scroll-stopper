# Scroll Stopper — Build Spec

## Progressive Stories

### Story 1: Extension Skeleton ✅ → commit
**Goal:** A Chrome extension that loads on x.com and logs "Scroll Stopper active" to console.
- manifest.json (Manifest V3)
- content.ts — injects on x.com/twitter.com, logs to console
- Basic TypeScript build setup (esbuild or tsc)
- Load as unpacked extension and verify it runs
**Test:** Open x.com → check console → see "Scroll Stopper active"

### Story 2: Tweet Counter ✅ → commit
**Goal:** Count tweets as they render in the feed and display count in console.
- MutationObserver watching for `article[data-testid="tweet"]` elements
- De-duplicate using a Set of observed DOM nodes
- Log: "Tweet #1 rendered", "Tweet #2 rendered", etc.
- Handle SPA navigation (x.com doesn't do full page reloads)
**Test:** Open x.com → scroll → see accurate tweet count in console (no duplicates)

### Story 3: Tab Detection ✅ → commit
**Goal:** Detect whether user is on For You or Following tab.
- Query `[role="tab"][aria-selected="true"]` to get active tab
- Maintain separate counters per tab
- Log: "For You: 5 tweets | Following: 3 tweets"
- Re-detect on tab switch
**Test:** Switch between For You and Following → see separate counters updating correctly

### Story 4: Blocking Overlay ✅ → commit
**Goal:** After N tweets, inject a blocking overlay that stops further scrolling.
- When counter hits limit (default 10), inject overlay
- Overlay covers the feed area (not the entire page — sidebar, header, DMs still accessible)
- Overlay message: "You've seen your 10 tweets. Time for a break."
- Shows countdown to next reset
- Optional "I need 5 more" button (adds 5 tweets, one-time per session)
**Test:** Scroll past 10 tweets → overlay appears → can still access DMs/search/profile

### Story 5: Persistence & Reset Timer ✅ → commit
**Goal:** Remember tweet counts across page refreshes and reset after configurable interval.
- Store in chrome.storage.local: { forYouCount, followingCount, lastResetTimestamp }
- On page load: check if reset interval has passed → reset if yes
- Default reset: every 4 hours
- Counts persist across tab closes and page refreshes
**Test:** See 8 tweets → close tab → reopen x.com → counter starts at 8, not 0

### Story 6: Popup Settings UI ✅ → commit
**Goal:** Settings popup accessible from extension icon.
- Clean minimal popup UI
- Settings:
  - Tweet limit per tab (slider: 5-50, default 10)
  - Reset interval (dropdown: 1h, 2h, 4h, 8h, 12h, 24h — default 4h)
  - Enable/disable per tab (For You on/off, Following on/off)
  - On/off toggle for entire extension
- Current status display: "For You: 7/10 | Following: 3/10 | Resets in 2h 15m"
- Save to chrome.storage.local, content script reads on change
**Test:** Change limit to 5 → scroll x.com → overlay at 5 tweets

### Story 7: Polish & Edge Cases ✅ → commit
**Goal:** Handle all edge cases and polish the experience.
- Promoted tweets: skip counting (they have `[data-testid="placementTracking"]`)
- Thread expansion: clicking into a thread doesn't count as new tweets
- Profile/search feeds: don't count (only home timeline)
- Overlay design polish: clean typography, subtle animation, dark theme matching X
- Extension icon badge showing remaining tweets ("7" badge)
- Graceful handling of X DOM changes
**Test:** Full end-to-end: install → configure → scroll → hit limit → verify DMs work → wait for reset → scroll again

### Story 8: Chrome Web Store Prep ✅ → ship
**Goal:** Ready for Chrome Web Store submission.
- README.md with screenshots
- Privacy policy (we store nothing remotely — all local)
- Extension icons (16, 32, 48, 128px)
- Store listing description and screenshots
- Build script that outputs a .zip for upload
**Test:** Built .zip loads cleanly as unpacked extension with all features working

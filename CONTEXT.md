# Scroll Stopper — Project Context

## What Is This?
A Chrome extension that stops doomscrolling on X/Twitter by counting actual tweets rendered and blocking the feed after a configurable limit. Standalone product — no connection to X Brief.

## Core Concept
- Count actual tweets (not scroll events, not time)
- Default: 10 tweets on For You + 10 tweets on Following per 4-hour window
- After limit: inject a blocking overlay — feed is done
- Everything else works normally (DMs, search, posting, notifications, profiles)
- Configurable limits and reset intervals

## Tech Stack
- Chrome Extension (Manifest V3)
- Content script (TypeScript) injecting on x.com
- MutationObserver for tweet counting
- chrome.storage.local for persistence
- Popup UI for settings

## Key Technical Details
- X's tweet elements: `article[data-testid="tweet"]`
- Tab detection (For You vs Following): `[data-testid="ScrollSnap-List"] [role="tab"][aria-selected="true"]`
- X is a SPA — watch for navigation changes, not page loads
- Feed container: `div[data-testid="primaryColumn"]`
- Blocking overlay: position:fixed, high z-index, covers feed area only

## Development Approach
Build in progressive stories. Small commits. Test each piece before moving on.

console.log('Scroll Stopper active');

const seenTweets = new WeakSet<Element>();
let tweetCount = 0;

const observer = new MutationObserver(() => {
  const tweets = document.querySelectorAll("article[data-testid='tweet']");

  for (const tweet of tweets) {
    if (seenTweets.has(tweet)) {
      continue;
    }

    seenTweets.add(tweet);
    tweetCount += 1;
    console.log(`Tweet #${tweetCount} seen`);
  }
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
});

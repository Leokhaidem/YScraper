console.log("🚀 WhatsApp YouTube Scraper Active");

const ytDataMap = new Map();
let isScanning = false;

// Extract video ID from various YouTube URL formats
function extractVideoId(url) {
  try {
    const urlObj = new URL(url);
    
    // youtube.com/watch?v=VIDEOID
    if (urlObj.hostname.includes('youtube.com')) {
      return urlObj.searchParams.get('v');
    }
    
    // youtu.be/VIDEOID
    if (urlObj.hostname === 'youtu.be') {
      return urlObj.pathname.slice(1).split('?')[0];
    }
    
    // youtube.com/embed/VIDEOID
    if (urlObj.pathname.includes('/embed/')) {
      return urlObj.pathname.split('/embed/')[1].split('?')[0];
    }
    
    // youtube.com/shorts/VIDEOID
    if (urlObj.pathname.includes('/shorts/')) {
      return urlObj.pathname.split('/shorts/')[1].split('?')[0];
    }
    
  } catch (e) {
    console.error("Error parsing URL:", url, e);
  }
  
  return null;
}

// Fetch YouTube video data via background script
async function fetchYouTubeMetadata(videoId) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      { action: "fetchYouTube", videoId },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error("Runtime error:", chrome.runtime.lastError);
          resolve(null);
        } else {
          resolve(response);
        }
      }
    );
  });
}

// Main function to scan WhatsApp for YouTube links
async function scanForYouTubeLinks() {
  if (isScanning) {
    console.log("⏳ Scan already in progress, skipping...");
    return;
  }
  
  isScanning = true;
  console.log("🔍 Scanning WhatsApp for YouTube links...");

  try {
    // Find all links in WhatsApp (messages, descriptions, etc.)
    const linkSelectors = [
      "a[href*='youtube.com']",
      "a[href*='youtu.be']",
      "span._ao3e[title*='youtube']", // WhatsApp might wrap links
    ];
    
    const allLinks = document.querySelectorAll(linkSelectors.join(','));
    console.log(`📊 Found ${allLinks.length} potential YouTube link(s)`);

    let newLinksCount = 0;

    for (const element of allLinks) {
      const url = element.href || element.textContent;
      
      if (!url || !url.includes('youtube') && !url.includes('youtu.be')) {
        continue;
      }

      const videoId = extractVideoId(url);
      
      if (!videoId) {
        console.log("⚠️ Could not extract video ID from:", url);
        continue;
      }

      // Skip if already processed
      if (ytDataMap.has(videoId)) {
        continue;
      }

      newLinksCount++;
      console.log(`🆕 New video found: ${videoId}`);

      // Add placeholder
      ytDataMap.set(videoId, {
        videoId,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        title: "⏳ Fetching...",
        channel: "⏳ Fetching...",
        views: "...",
        likes: "...",
        uploadDate: "...",
        description: "...",
        duration: "...",
        scannedAt: new Date().toISOString()
      });

      // Fetch metadata asynchronously
      fetchYouTubeMetadata(videoId).then((metadata) => {
        if (metadata && metadata.success) {
          ytDataMap.set(videoId, {
            videoId,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            ...metadata,
            scannedAt: ytDataMap.get(videoId).scannedAt
          });
          console.log(`✅ Metadata fetched for: ${metadata.title}`);
        } else {
          console.log(`❌ Failed to fetch metadata for: ${videoId}`);
        }
        saveToStorage();
      });
    }

    if (newLinksCount > 0) {
      console.log(`✨ Added ${newLinksCount} new video(s)`);
      saveToStorage();
    }

  } catch (error) {
    console.error("Error during scan:", error);
  } finally {
    isScanning = false;
  }
}

// Save collected data to Chrome storage
function saveToStorage() {
  const dataArray = Array.from(ytDataMap.values());
  
  chrome.storage.local.set(
    { youtubeLinks: dataArray },
    () => {
      if (chrome.runtime.lastError) {
        console.error("Storage error:", chrome.runtime.lastError);
      } else {
        console.log(`💾 Saved ${dataArray.length} video(s) to storage`);
      }
    }
  );
}

// Load existing data from storage on startup
chrome.storage.local.get("youtubeLinks", (result) => {
  if (result.youtubeLinks && Array.isArray(result.youtubeLinks)) {
    result.youtubeLinks.forEach(item => {
      ytDataMap.set(item.videoId, item);
    });
    console.log(`📂 Loaded ${ytDataMap.size} existing video(s) from storage`);
  }
});

// Initial scan after page loads
setTimeout(() => {
  scanForYouTubeLinks();
}, 3000);

// Periodic scanning every 10 seconds
setInterval(scanForYouTubeLinks, 10000);

// Watch for DOM changes (new messages)
let mutationTimeout;
const observer = new MutationObserver(() => {
  clearTimeout(mutationTimeout);
  mutationTimeout = setTimeout(() => {
    scanForYouTubeLinks();
  }, 2000);
});

// Start observing WhatsApp's message container
const messageContainer = document.querySelector('#main') || document.body;
observer.observe(messageContainer, { 
  childList: true, 
  subtree: true 
});

console.log("✅ WhatsApp YouTube Scraper initialized");
console.log("Background service worker ready");

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "fetchYouTube") {
    fetchYouTubeData(request.videoId).then(sendResponse);
    return true; // Keep message channel open for async response
  }
});

async function fetchYouTubeData(videoId) {
  try {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();

    // Extract data from various possible locations in the HTML
    const data = extractVideoData(html);
    
    return {
      success: true,
      ...data,
      fetchedAt: new Date().toISOString()
    };

  } catch (error) {
    console.error("Fetch error for video:", videoId, error);
    return {
      success: false,
      title: "Error fetching data",
      channel: "Unknown",
      views: "N/A",
      likes: "N/A",
      uploadDate: "N/A",
      description: "N/A",
      error: error.message
    };
  }
}

function extractVideoData(html) {
  // Try multiple extraction methods for robustness
  
  // Title
  const title = 
    html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ||
    html.match(/<meta name="title" content="([^"]+)"/)?.[1] ||
    html.match(/"title":"([^"]+)"/)?.[1] ||
    "Unknown Title";

  // Channel/Author
  const channel = 
    html.match(/"ownerChannelName":"([^"]+)"/)?.[1] ||
    html.match(/"author":"([^"]+)"/)?.[1] ||
    html.match(/<link itemprop="name" content="([^"]+)"/)?.[1] ||
    "Unknown Channel";

  // View Count
  let views = "Unknown";
  const viewMatch = html.match(/"viewCount":"(\d+)"/);
  if (viewMatch) {
    views = formatNumber(parseInt(viewMatch[1]));
  }

  // Likes - YouTube often hides exact numbers
  const likesMatch = 
    html.match(/"label":"([\d,\.]+[KMB]?) likes"/i)?.[1] ||
    html.match(/"accessibilityText":"([\d,]+) likes"/)?.[1];
  const likes = likesMatch || "Hidden";

  // Upload Date
  const uploadDate = 
    html.match(/"uploadDate":"([^"]+)"/)?.[1] ||
    html.match(/"publishDate":"([^"]+)"/)?.[1] ||
    "Unknown";

  // Description (truncated)
  let description = 
    html.match(/<meta property="og:description" content="([^"]+)"/)?.[1] ||
    html.match(/"shortDescription":"([^"]+)"/)?.[1] ||
    "";
  
  if (description.length > 200) {
    description = description.substring(0, 200) + "...";
  }

  // Duration
  const duration = 
    html.match(/"lengthSeconds":"(\d+)"/)?.[1] ||
    html.match(/<meta itemprop="duration" content="PT(\d+)M(\d+)S"/)?.slice(1, 3).join(":") ||
    "Unknown";

  return {
    title: cleanText(title),
    channel: cleanText(channel),
    views,
    likes,
    uploadDate,
    description: cleanText(description),
    duration: formatDuration(duration)
  };
}

function cleanText(text) {
  return text
    .replace(/\\u[\dA-F]{4}/gi, (match) => 
      String.fromCharCode(parseInt(match.replace(/\\u/g, ''), 16))
    )
    .replace(/\\n/g, ' ')
    .replace(/\\/g, '')
    .trim();
}

function formatNumber(num) {
  if (num >= 1000000000) return (num / 1000000000).toFixed(1) + "B";
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}

function formatDuration(seconds) {
  if (typeof seconds === 'string' && seconds.includes(':')) return seconds;
  if (isNaN(seconds)) return "Unknown";
  
  const sec = parseInt(seconds);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}
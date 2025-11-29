// Load and display data when popup opens
async function loadData() {
  const { youtubeLinks = [] } = await chrome.storage.local.get("youtubeLinks");
  displayData(youtubeLinks);
}

function displayData(links) {
  const countEl = document.getElementById("count");
  const previewEl = document.getElementById("preview");

  countEl.textContent = links.length;

  if (links.length === 0) {
    previewEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔍</div>
        <p>No YouTube links found yet</p>
        <p style="font-size: 11px; margin-top: 8px;">Open WhatsApp Web to start scanning</p>
      </div>
    `;
    return;
  }

  // Sort by scanned date (newest first)
  const sortedLinks = [...links].sort((a, b) => 
    new Date(b.scannedAt || 0) - new Date(a.scannedAt || 0)
  );

  previewEl.innerHTML = sortedLinks
    .map((video) => {
      const viewsText = video.views !== "..." && video.views !== "Unknown" 
        ? `👁️ ${video.views}` 
        : "";
      const likesText = video.likes !== "..." && video.likes !== "Hidden" 
        ? `👍 ${video.likes}` 
        : "";
      const durationText = video.duration !== "..." && video.duration !== "Unknown" 
        ? `⏱️ ${video.duration}` 
        : "";

      return `
        <div class="video-item">
          <div class="video-title">${escapeHtml(video.title)}</div>
          <div class="video-channel">📺 ${escapeHtml(video.channel)}</div>
          <div class="video-stats">
            ${viewsText}
            ${likesText}
            ${durationText}
          </div>
          <a href="${video.url}" target="_blank" class="video-url">${video.url}</a>
        </div>
      `;
    })
    .join("");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Export to CSV
function exportToCSV(links) {
  if (links.length === 0) {
    alert("No data to export!");
    return;
  }

  // CSV Headers
  const headers = [
    "Title",
    "Channel",
    "Views",
    "Likes",
    "Duration",
    "Upload Date",
    "Description",
    "URL",
    "Video ID",
    "Scanned At"
  ];

  // Create CSV content
  let csv = headers.join(",") + "\n";

  links.forEach((video) => {
    const row = [
      escapeCsvField(video.title),
      escapeCsvField(video.channel),
      escapeCsvField(video.views),
      escapeCsvField(video.likes),
      escapeCsvField(video.duration),
      escapeCsvField(video.uploadDate),
      escapeCsvField(video.description),
      escapeCsvField(video.url),
      escapeCsvField(video.videoId),
      escapeCsvField(video.scannedAt)
    ];
    csv += row.join(",") + "\n";
  });

  // Create blob and download
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
  const filename = `youtube_links_${timestamp}.csv`;

  chrome.downloads.download({
    url: url,
    filename: filename,
    saveAs: true
  }, (downloadId) => {
    if (chrome.runtime.lastError) {
      console.error("Download error:", chrome.runtime.lastError);
      alert("Export failed. Please try again.");
    } else {
      console.log("Download started:", downloadId);
      // Show success message
      const exportBtn = document.getElementById("export");
      const originalText = exportBtn.textContent;
      exportBtn.textContent = "✅ Exported!";
      setTimeout(() => {
        exportBtn.textContent = originalText;
      }, 2000);
    }
  });
}

function escapeCsvField(field) {
  if (field == null) return '""';
  
  const strField = String(field);
  
  // If field contains comma, quote, or newline, wrap in quotes and escape quotes
  if (strField.includes(',') || strField.includes('"') || strField.includes('\n')) {
    return `"${strField.replace(/"/g, '""')}"`;
  }
  
  return `"${strField}"`;
}

// Clear all data
async function clearData() {
  if (!confirm("Are you sure you want to clear all scraped data?")) {
    return;
  }

  await chrome.storage.local.set({ youtubeLinks: [] });
  displayData([]);
  
  const clearBtn = document.getElementById("clear");
  const originalText = clearBtn.textContent;
  clearBtn.textContent = "✅ Cleared!";
  setTimeout(() => {
    clearBtn.textContent = originalText;
  }, 2000);
}

// Event Listeners
document.addEventListener("DOMContentLoaded", () => {
  loadData();

  document.getElementById("export").addEventListener("click", async () => {
    const { youtubeLinks = [] } = await chrome.storage.local.get("youtubeLinks");
    exportToCSV(youtubeLinks);
  });

  document.getElementById("refresh").addEventListener("click", () => {
    loadData();
    
    const refreshBtn = document.getElementById("refresh");
    const originalText = refreshBtn.textContent;
    refreshBtn.textContent = "🔄 Refreshed!";
    setTimeout(() => {
      refreshBtn.textContent = originalText;
    }, 1000);
  });

  document.getElementById("clear").addEventListener("click", clearData);
});

// Listen for storage changes and update display
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.youtubeLinks) {
    displayData(changes.youtubeLinks.newValue || []);
  }
});
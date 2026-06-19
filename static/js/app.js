// --- Application State ---
let allNotes = [];
let filteredNotes = [];
let currentFilter = 'all';
let searchQuery = '';
let selectedNote = null;
let activeTags = new Set();

// Progress Ring Configuration for Tweet Counter
const PROGRESS_MAX = 280;
const CIRCLE_RADIUS = 12;
const CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS; // ~75.4

// --- DOM Elements ---
const refreshBtn = document.getElementById('refresh-btn');
const typeFilter = document.getElementById('type-filter');
const searchInput = document.getElementById('search-input');
const clearSearch = document.getElementById('clear-search');
const timelineContainer = document.getElementById('timeline-container');
const emptyState = document.getElementById('empty-state');
const lastUpdatedText = document.getElementById('last-updated-text');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Stat Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statAnnouncements = document.getElementById('stat-announcements');
const statIssues = document.getElementById('stat-issues');
const statCards = document.querySelectorAll('.stat-card');

// Modal Elements
const tweetModal = document.getElementById('tweet-overlay') || document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const tweetPreviewText = document.getElementById('tweet-preview-text');
const tweetPreviewLinkCard = document.getElementById('tweet-preview-link-card');
const charCountText = document.getElementById('char-count');
const charWarningMsg = document.getElementById('char-warning-msg');
const progressCircle = document.getElementById('progress-circle');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const publishTweetBtn = document.getElementById('publish-tweet-btn');
const helperTags = document.querySelectorAll('.helper-tag');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    fetchNotes(false); // Initial load (loads cached notes)
    
    // Set circle circumference
    if (progressCircle) {
        progressCircle.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
        progressCircle.style.strokeDashoffset = CIRCUMFERENCE;
    }
});

// --- Event Listeners Setup ---
function setupEventListeners() {
    // Refresh button
    refreshBtn.addEventListener('click', () => fetchNotes(true));

    // Filters & Search
    typeFilter.addEventListener('change', (e) => {
        currentFilter = e.target.value;
        syncFilterStates(currentFilter);
        applyFilters();
    });

    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearch.style.display = searchQuery.length > 0 ? 'block' : 'none';
        applyFilters();
    });

    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearch.style.display = 'none';
        applyFilters();
    });

    resetFiltersBtn.addEventListener('click', resetFilters);

    // Dashboard Cards Filters
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const filterType = card.getAttribute('data-filter');
            
            // Toggle active visual state
            statCards.forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            
            // Sync with select filter
            typeFilter.value = filterType;
            currentFilter = filterType;
            applyFilters();
        });
    });

    // Modal Close
    closeModalBtn.addEventListener('click', closeTweetComposer);
    
    // Close modal on click outside container
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });

    // Keyboard support for modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !tweetModal.classList.contains('hidden')) {
            closeTweetComposer();
        }
    });

    // Composer Input Events
    tweetTextarea.addEventListener('input', handleTextareaChange);

    // Helper Tags Toggles
    helperTags.forEach(tag => {
        tag.addEventListener('click', () => {
            const tagValue = tag.getAttribute('data-tag');
            if (activeTags.has(tagValue)) {
                activeTags.delete(tagValue);
                tag.classList.remove('selected');
            } else {
                activeTags.add(tagValue);
                tag.classList.add('selected');
            }
            rebuildTweetFromSelections();
        });
    });

    // Action Buttons in Modal
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    publishTweetBtn.addEventListener('click', publishTweetToX);
}

// --- Fetching Data ---
async function fetchNotes(forceRefresh = false) {
    setLoadingState(true);
    
    try {
        const url = `/api/notes?refresh=${forceRefresh}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch release notes from API');
        
        const result = await response.json();
        
        if (result.success) {
            allNotes = result.notes;
            
            // Update last updated string
            if (result.last_updated) {
                lastUpdatedText.textContent = `Last updated: ${result.last_updated}`;
            } else {
                lastUpdatedText.textContent = 'Last updated: Just now';
            }

            updateDashboardStats();
            applyFilters();
            
            if (forceRefresh) {
                showToast('Release notes successfully updated!', 'success');
            }
        } else {
            throw new Error('API returned unsuccessful response');
        }
    } catch (error) {
        console.error('Error loading notes:', error);
        showToast('Error loading notes. Please try again.', 'error');
    } finally {
        setLoadingState(false);
    }
}

// --- UI Loading State Toggler ---
function setLoadingState(isLoading) {
    const shimmerContainer = document.querySelector('.loading-state');
    const headerStatusDot = document.querySelector('.status-dot');
    const headerStatusText = document.querySelector('.status-text');
    
    if (isLoading) {
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;
        
        headerStatusDot.className = 'status-dot refreshing';
        headerStatusText.textContent = 'Fetching feed...';
        
        // Show shimmers, hide notes and empty state
        if (shimmerContainer) shimmerContainer.classList.remove('hidden');
        emptyState.classList.add('hidden');
        
        // Clear current notes display
        document.querySelectorAll('.timeline-card').forEach(el => el.remove());
    } else {
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
        
        headerStatusDot.className = 'status-dot online';
        headerStatusText.textContent = 'Connected to Feed';
        
        if (shimmerContainer) shimmerContainer.classList.add('hidden');
    }
}

// --- Dashboard Stats Calculator ---
function updateDashboardStats() {
    let total = allNotes.length;
    let features = allNotes.filter(n => n.type.toLowerCase() === 'feature').length;
    let announcements = allNotes.filter(n => n.type.toLowerCase() === 'announcement').length;
    let issues = allNotes.filter(n => n.type.toLowerCase() === 'issue').length;

    statTotal.textContent = total;
    statFeatures.textContent = features;
    statAnnouncements.textContent = announcements;
    statIssues.textContent = issues;
}

// --- Sync filter dropdown with selected dashboard card ---
function syncFilterStates(filterValue) {
    statCards.forEach(card => {
        if (card.getAttribute('data-filter') === filterValue) {
            card.classList.add('active');
        } else {
            card.classList.remove('active');
        }
    });
}

// --- Apply Filter and Search Queries ---
function applyFilters() {
    // Clear currently rendered cards
    document.querySelectorAll('.timeline-card').forEach(el => el.remove());
    
    filteredNotes = allNotes.filter(note => {
        // 1. Type Match
        let typeMatch = true;
        if (currentFilter !== 'all') {
            typeMatch = note.type.toLowerCase() === currentFilter.toLowerCase();
        }
        
        // 2. Search Text Match
        let searchMatch = true;
        if (searchQuery) {
            const dateStr = note.date.toLowerCase();
            const textStr = note.text.toLowerCase();
            const typeStr = note.type.toLowerCase();
            searchMatch = textStr.includes(searchQuery) || dateStr.includes(searchQuery) || typeStr.includes(searchQuery);
        }
        
        return typeMatch && searchMatch;
    });

    if (filteredNotes.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        renderNotes(filteredNotes);
    }
}

// --- Reset Filters ---
function resetFilters() {
    searchInput.value = '';
    searchQuery = '';
    clearSearch.style.display = 'none';
    
    typeFilter.value = 'all';
    currentFilter = 'all';
    
    syncFilterStates('all');
    applyFilters();
}

// --- Note Rendering ---
function renderNotes(notes) {
    notes.forEach((note, index) => {
        const card = document.createElement('div');
        
        // Resolve entry class name
        const typeClass = `type-${note.type.toLowerCase().replace(/[^a-z0-9]/g, '-')}` || 'type-general';
        card.className = `timeline-card ${typeClass}`;
        
        // Cascade animation delay for neat staggered load
        card.style.animationDelay = `${index * 0.05}s`;
        
        // Format link
        const cleanLink = note.link ? `<a href="${note.link}" target="_blank" class="card-link" title="Open Release Page"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>` : '';

        // Inject contents
        card.innerHTML = `
            <div class="timeline-node"></div>
            <div class="card-header">
                <span class="card-badge">${note.type}</span>
                <div class="card-meta">
                    <span class="card-date"><i class="fa-regular fa-clock"></i> ${note.date}</span>
                    ${cleanLink}
                </div>
            </div>
            <div class="card-body">
                ${note.html}
            </div>
            <div class="card-footer">
                <button class="btn-tweet-card" data-index="${index}">
                    <i class="fa-brands fa-x-twitter"></i> Tweet This Update
                </button>
            </div>
        `;
        
        // Attach Event listener to card's tweet button
        const tweetBtn = card.querySelector('.btn-tweet-card');
        tweetBtn.addEventListener('click', () => {
            openTweetComposer(note);
        });

        // Add to DOM
        timelineContainer.appendChild(card);
    });
}

// --- URL Length Calculator for X (t.co conversion rules) ---
function getTweetLength(text) {
    // Regex for matching URLs
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    let length = text.length;
    const matches = text.match(urlRegex);
    
    if (matches) {
        for (const match of matches) {
            // Subtract the original URL length, and add 23 characters (as Twitter converts all links to t.co)
            length = length - match.length + 23;
        }
    }
    return length;
}

// --- Open Tweet Composer Modal ---
function openTweetComposer(note) {
    selectedNote = note;
    activeTags.clear();
    
    // De-select all tag chips
    helperTags.forEach(tag => tag.classList.remove('selected'));
    
    // Auto-select #BigQuery and #GCP initially
    const defaultTags = ['#BigQuery', '#GoogleCloud'];
    defaultTags.forEach(tagName => {
        activeTags.add(tagName);
        const element = Array.from(helperTags).find(el => el.getAttribute('data-tag') === tagName);
        if (element) element.classList.add('selected');
    });

    rebuildTweetFromSelections();
    
    // Set attachment display
    if (note.link) {
        tweetPreviewLinkCard.style.display = 'block';
        const domainEl = tweetPreviewLinkCard.querySelector('.attachment-domain');
        try {
            const urlObj = new URL(note.link);
            domainEl.textContent = urlObj.hostname;
        } catch(e) {
            domainEl.textContent = 'cloud.google.com';
        }
    } else {
        tweetPreviewLinkCard.style.display = 'none';
    }

    // Toggle Modal
    tweetModal.classList.remove('hidden');
    
    // Put cursor in textarea at the end
    tweetTextarea.focus();
    tweetTextarea.setSelectionRange(tweetTextarea.value.length, tweetTextarea.value.length);
}

// --- Close Tweet Composer Modal ---
function closeTweetComposer() {
    tweetModal.classList.add('hidden');
    selectedNote = null;
}

// --- Generate tweet body based on note and tags ---
function rebuildTweetFromSelections() {
    if (!selectedNote) return;
    
    const prefix = `[BigQuery Update] ${selectedNote.type}: `;
    const linkSuffix = selectedNote.link ? ` ${selectedNote.link}` : '';
    
    // Combine active tags
    const tagsArr = Array.from(activeTags);
    const tagsString = tagsArr.length > 0 ? '\n\n' + tagsArr.join(' ') : '';
    
    // Base template without body text
    const layoutWithoutBodyText = prefix + linkSuffix + tagsString;
    const reservedChars = getTweetLength(layoutWithoutBodyText);
    
    // Max chars for the body text of the note itself
    const maxBodyChars = PROGRESS_MAX - reservedChars;
    
    let bodyText = selectedNote.text;
    
    // Truncate body text if it exceeds available space
    if (bodyText.length > maxBodyChars) {
        // If maxBodyChars is negative (extreme case where tags+prefix takes > 280), set bodyText to empty
        if (maxBodyChars <= 3) {
            bodyText = '';
        } else {
            bodyText = bodyText.substring(0, maxBodyChars - 3).trim() + '...';
        }
    }
    
    // Set text draft
    const fullTweetDraft = `${prefix}${bodyText}${linkSuffix}${tagsString}`;
    tweetTextarea.value = fullTweetDraft;
    
    updateTweetStats(fullTweetDraft);
}

// --- Textarea Input Listener Handler ---
function handleTextareaChange() {
    const text = tweetTextarea.value;
    updateTweetStats(text);
}

// --- Sync Tweet Preview Card, Counter & Warning ---
function updateTweetStats(text) {
    // 1. Sync simulated preview
    // Replace URL strings in preview with a stylized anchor tag, and handle line breaks
    let htmlContent = escapeHtml(text);
    
    // Re-linkify URLs in preview HTML
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    htmlContent = htmlContent.replace(urlRegex, '<span class="x-link">$1</span>');
    tweetPreviewText.innerHTML = htmlContent;
    
    // 2. Character Count calculations (respecting t.co conversion)
    const count = getTweetLength(text);
    charCountText.textContent = `${count}/${PROGRESS_MAX}`;
    
    // 3. Update Progress Ring indicator
    updateProgressRing(count);
    
    // 4. Warning alert
    if (count > PROGRESS_MAX) {
        charWarningMsg.classList.add('active');
        charCountText.style.color = 'var(--color-issue)';
        publishTweetBtn.disabled = true;
    } else {
        charWarningMsg.classList.remove('active');
        charCountText.style.color = 'var(--text-secondary)';
        publishTweetBtn.disabled = false;
    }
}

// --- Animated SVG Radial Progress Ring controller ---
function updateProgressRing(count) {
    if (!progressCircle) return;
    
    // Clamp progress percent between 0 and 1
    const percent = Math.min(count / PROGRESS_MAX, 1);
    
    // Calculate SVG stroke offset
    const offset = CIRCUMFERENCE - (percent * CIRCUMFERENCE);
    progressCircle.style.strokeDashoffset = offset;
    
    // Set circle stroke color dynamically based on limit warnings
    if (count > PROGRESS_MAX) {
        progressCircle.style.stroke = 'var(--color-issue)'; // Red
    } else if (count > PROGRESS_MAX - 30) {
        progressCircle.style.stroke = 'var(--color-announcement)'; // Orange (close to limit)
    } else {
        progressCircle.style.stroke = 'var(--accent-blue)'; // Neon Cyan
    }
}

// --- Clipboard Copy Handler ---
async function copyTweetToClipboard() {
    const tweetText = tweetTextarea.value;
    try {
        await navigator.clipboard.writeText(tweetText);
        showToast('Tweet copied to clipboard!', 'success');
    } catch (err) {
        console.error('Failed to copy to clipboard:', err);
        showToast('Failed to copy text. Please select and copy manually.', 'error');
    }
}

// --- Publish to X (Twitter Web Intent launcher) ---
function publishTweetToX() {
    const tweetText = tweetTextarea.value;
    const tweetLen = getTweetLength(tweetText);
    
    if (tweetLen > PROGRESS_MAX) {
        showToast('Tweet is too long! Please shorten it before posting.', 'error');
        return;
    }
    
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(intentUrl, '_blank');
    
    // Close composer modal
    closeTweetComposer();
    showToast('Redirected to X Composer!', 'success');
}

// --- Toast Notification Display System ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') iconClass = 'fa-solid fa-circle-xmark';
    if (type === 'warning') iconClass = 'fa-solid fa-circle-exclamation';
    
    toast.innerHTML = `
        <i class="${iconClass}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Automatically fade out and remove toast after 3.2 seconds
    setTimeout(() => {
        toast.style.animation = 'toastIn 0.3s reverse forwards';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3200);
}

// --- Utility: Safe HTML Escape ---
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}

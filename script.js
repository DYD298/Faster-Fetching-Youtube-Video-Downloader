/**
 * YT-Downloader Script
 * Handles UI interactions, validation, and API data fetching.
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const input = document.getElementById('videoUrlInput');
    const downloadBtn = document.getElementById('downloadBtn');
    const errorMsg = document.getElementById('errorMsg');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const resultCard = document.getElementById('resultCard');
    const featuresSection = document.getElementById('featuresSection');

    // Result Elements
    const videoThumb = document.getElementById('videoThumb');
    const videoTitle = document.getElementById('videoTitle');
    const videoDuration = document.getElementById('videoDuration');
    const viewCount = document.getElementById('viewCount');
    const formatGrid = document.getElementById('formatGrid');

    // Constants
    const YOUTUBE_REGEX = /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/;

    // Public APIs - Failover Pool
    // Expanded list of community instances
    const COBALT_INSTANCES = [
        'https://api.cobalt.tools/api/json',
        'https://cobalt.api.sc',
        'https://cobalt.kp.sh',
        'https://api.server.cobalt.tools',
        'https://cobalt.q13.me',
        'https://api.cobalt.host',
        'https://co.wuk.sh',
        'https://cobalt-api.hyper.lol',
        'https://cobalt.api.timelessnesses.me',
        'https://api-dl.cgm.rs',
        'https://cobalt.synzr.space',
        'https://capi.oak.li',
        'https://co.tskau.team',
        'https://api.co.rooot.gay',
        'https://cobalt.meowing.de',
        'https://cobalt.synaptic.lol',
        'https://cobalt.furry.bot'
    ].sort(() => Math.random() - 0.5); // Randomize to distribute load

    // Event Listeners
    downloadBtn.addEventListener('click', handleDownload);
    input.addEventListener('input', () => {
        errorMsg.classList.add('hidden', 'opacity-0');
        input.classList.remove('text-red-500');
    });

    // Enable "Enter" key submission
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleDownload();
    });

    /**
     * Main Handler
     */
    async function handleDownload() {
        const url = input.value.trim();

        // 1. Validation
        const match = url.match(YOUTUBE_REGEX);
        if (!match) {
            showError("Please enter a valid YouTube URL (e.g., youtube.com/watch?v=...)");
            return;
        }

        const videoId = match[4];

        // 2. UI State: Loading
        setLoading(true);
        hideResult();

        try {
            // 3. Fetch Metadata (Title, Thumbnail) from YouTube oEmbed
            const oEmbedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
            const metadataResponse = await fetch(oEmbedUrl);
            if (!metadataResponse.ok) throw new Error("Failed to fetch video metadata");
            const metadata = await metadataResponse.json();

            // 4. Render Result
            renderResult(metadata, videoId, url);

            // 5. UI State: Success
            setLoading(false);
            showResult();

        } catch (error) {
            setLoading(false);
            showError("Video not found or unavailable. Please check the URL.");
            console.error(error);
        }
    }

    /**
     * Render the Video Card with Options
     */
    function renderResult(metadata, videoId, videoUrl) {
        videoThumb.src = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`; // High res thumb
        videoTitle.textContent = metadata.title;
        videoDuration.textContent = "HD"; // oEmbed doesn't provide duration
        viewCount.textContent = "YouTube Video"; // oEmbed doesn't provide views

        // Clear previous buttons
        formatGrid.innerHTML = '';

        // Define options (Cobalt handles quality selection automatically usually, but we can request specific)
        // For simplicity with this public API, we offer a direct "Best Video" and "Best Audio"
        const options = [
            { label: '720p/1080p MP4', type: 'video', icon: 'video' },
            { label: 'Best Audio MP3', type: 'audio', icon: 'music' }
        ];

        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = `group flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-red-500/30 transition-all duration-300 animate-slide-up`;

            // Handle Click
            btn.onclick = () => fetchDownloadLink(videoUrl, opt.type, btn);

            btn.innerHTML = `
                <div class="flex flex-col items-start leading-tight">
                    <span class="font-bold text-white group-hover:text-red-400 transition-colors">${opt.label}</span>
                    <span class="text-xs text-brand-muted">Auto-Best Quality</span>
                </div>
                <div class="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-red-600 group-hover:text-white transition-all shadow-md group-hover:shadow-red-600/20">
                    ${getIconSvg(opt.icon)}
                </div>
            `;
            formatGrid.appendChild(btn);
        });
    }

    /**
     * Fetch Download Link from Cobalt API with Failover
     */
    async function fetchDownloadLink(videoUrl, mode, btnElement) {
        const originalContent = btnElement.innerHTML;

        // Loader on button
        btnElement.innerHTML = `<div class="flex items-center justify-center w-full"><div class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div></div>`;
        btnElement.disabled = true;

        const payload = {
            url: videoUrl,
            vCodec: 'h264',
            vQuality: 'max',
            aFormat: 'mp3',
            isAudioOnly: mode === 'audio'
        };

        // Try instances one by one
        let success = false;
        let errors = [];

        for (const baseUrl of COBALT_INSTANCES) {
            if (success) break;

            try {
                // Determine if URL needs /api/json appended
                let apiUrl = baseUrl;
                if (!apiUrl.endsWith('/api/json')) {
                    apiUrl = `${baseUrl.replace(/\/$/, '')}/api/json`;
                }

                console.log(`Trying server: ${apiUrl}`);

                const response = await fetch(apiUrl, {
                    method: 'POST',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload),
                    signal: AbortSignal.timeout(8000) // Increased timeout
                });

                if (!response.ok) {
                    throw new Error(`Status ${response.status}`);
                }

                const data = await response.json();

                // Handle various success statuses
                // 'tunnel' is common for some instances
                if (['stream', 'redirect', 'tunnel'].includes(data.status)) {
                    window.open(data.url, '_blank');
                    resetButton(btnElement, originalContent, "Done!", true);
                    success = true;
                } else if (data.status === 'picker' && data.picker.length > 0) {
                    window.open(data.picker[0].url, '_blank');
                    resetButton(btnElement, originalContent, "Done!", true);
                    success = true;
                } else if (data.status === 'error') {
                    // API explicitly returned an error
                    throw new Error(data.text || "Unknown API Error");
                } else {
                    throw new Error(`Unexpected status: ${data.status}`);
                }

            } catch (error) {
                console.warn(`Failed ${baseUrl}:`, error);
                errors.push(`${baseUrl.split('/')[2]}: ${error.message}`);
            }
        }

        if (!success) {
            resetButton(btnElement, originalContent, "Failed", false);
            // Show a more detailed error message to help debugging
            const errorDetails = errors.slice(0, 3).join(', '); 
            alert(`Download failed. All servers are busy or unreachable.\nDetails: ${errorDetails}...`);
        }
    }

    function resetButton(btn, originalContent, msg, success) {
        btn.innerHTML = `<span class="${success ? 'text-green-400' : 'text-red-400'} font-bold">${msg}</span>`;
        setTimeout(() => {
            btn.innerHTML = originalContent;
            btn.disabled = false;
        }, 2000);
    }

    function getIconSvg(type) {
        if (type === 'music') {
            return `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" /></svg>`;
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>`;
    }

    function setLoading(isLoading) {
        if (isLoading) {
            loadingSpinner.classList.remove('hidden');
            loadingSpinner.classList.add('flex');
            featuresSection.classList.add('opacity-50', 'blur-sm');
        } else {
            loadingSpinner.classList.add('hidden');
            loadingSpinner.classList.remove('flex');
            featuresSection.classList.remove('opacity-50', 'blur-sm');
        }
    }

    function showResult() {
        resultCard.classList.remove('hidden');
        if (window.innerWidth < 768) {
            resultCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    function hideResult() {
        resultCard.classList.add('hidden');
    }

    function showError(msg) {
        errorMsg.textContent = msg;
        errorMsg.classList.remove('hidden', 'opacity-0');
        input.classList.add('text-red-500');
        const container = input.parentElement;
        container.classList.add('animate-[pulse_0.2s_ease-in-out_2]');
        setTimeout(() => container.classList.remove('animate-[pulse_0.2s_ease-in-out_2]'), 500);
    }
});

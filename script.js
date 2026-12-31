const DAILY_MOOD = "taking photos,,,,";

const DOODLE_GALLERY = [
    { src: "recentdrawing.jpg", caption: "♡ recent doodle ♡" }
];

const NOTEPAD_STORAGE_KEY = "sveta_notepad_draft_v1";
const VISITOR_ID_KEY = "sveta_visitor_id_v1";
const VISITOR_COUNT_KEY = "sveta_visitor_count_v1";
const VISITOR_LAST_SEEN_KEY = "sveta_visitor_last_seen_v1";
const OWNER_FLAG_KEY = "sveta_owner_flag_v1";

const CORRECT_PASSWORD = "sex";
const PASSWORD_HINT = "psst... the password is 'sex'";
const SECRET_CAM_LINK = "https://share.myfreecams.com/Puppyc0w/blogs";

const liminalMessages = [
    "You have been here before.",
    "There is nothing left to click.",
    "Are you sure you are awake?",
    "The walls are breathing.",
    "It is looking at you.",
    "Please stop tapping the glass."
];

const idleWhispers = [
    "still snowy out there...",
    "someone left the window cracked.",
    "quiet on the desktop, isn't it?",
    "the snow keeps falling even when nobody's looking."
];

const notepadSecrets = [
    { keyword: "frost", message: "u acknowledged winter mode ❄️", themeClass: "frost" },
    { keyword: "kitti", message: "♡ hey there, leaving little notes in the snow? ♡", themeClass: "kitti" },
    { keyword: "sveta", message: "🌀 u seem sleepy... Let's kiss", themeClass: "sveta" },
    { keyword: "horny", message: "wow... I had a feeling...", themeClass: "horny" }
];

const clickAudio = document.getElementById('ui-click-sound');

function playClickSound() {
    if (clickAudio) {
        clickAudio.currentTime = 0;
        clickAudio.play().catch(() => {});
    }
}

document.addEventListener('click', (e) => {
    const isClickable = e.target.closest('.icon, button, a, #start-btn, #clock, #user-avatar, #start-avatar');
    if (isClickable) {
        playClickSound();
    }
});

// --- Visitor identity & owner bookmark flag ---
function syncOwnerFlagFromUrl() {
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("me") === "1") {
            localStorage.setItem(OWNER_FLAG_KEY, "true");
        } else if (params.get("me") === "0") {
            localStorage.removeItem(OWNER_FLAG_KEY);
        }
    } catch {
        // Ignore storage/URL errors
    }
}

function getVisitorInfo(incrementCount = false) {
    let id = "none";
    let visits = 1;
    let lastSeen = "first visit";
    let isOwner = false;

    try {
        id = localStorage.getItem(VISITOR_ID_KEY);
        if (!id) {
            id = "v_" + Math.random().toString(36).slice(2, 8);
            localStorage.setItem(VISITOR_ID_KEY, id);
        }

        const prevCount = Number(localStorage.getItem(VISITOR_COUNT_KEY) || 0);
        visits = incrementCount ? prevCount + 1 : Math.max(prevCount, 1);
        lastSeen = localStorage.getItem(VISITOR_LAST_SEEN_KEY) || "first visit";

        if (incrementCount) {
            localStorage.setItem(VISITOR_COUNT_KEY, String(visits));
            localStorage.setItem(VISITOR_LAST_SEEN_KEY, new Date().toLocaleString());
        }

        isOwner = localStorage.getItem(OWNER_FLAG_KEY) === "true";
    } catch {
        // Fallback if storage is restricted
    }

    const screenInfo = window.screen
        ? `${window.screen.width}x${window.screen.height}`
        : "unknown";

    let tz = "unknown";
    try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
    } catch {
        tz = "unknown";
    }

    return {
        id,
        visits,
        lastSeen,
        isOwner,
        screen: screenInfo,
        tz,
        clientTime: new Date().toLocaleTimeString("en-US", { hour12: true })
    };
}

function sendLogEvent(data = {}, incrementCount = false) {
    const visitor = getVisitorInfo(incrementCount);
    const payload = JSON.stringify({
        path: window.location.pathname + window.location.search,
        referrer: document.referrer || "direct",
        ...data,
        visitor,
        isOwner: visitor.isOwner
    });

    if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/log", blob);
        return;
    }

    if (typeof fetch === "function") {
        fetch("/api/log", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            keepalive: true
        }).catch(() => {});
    }
}

function logVisit() {
    sendLogEvent({ type: "visit" }, true);
}

let lastReturnLogAt = 0;
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        const now = Date.now();
        if (now - lastReturnLogAt > 15000) {
            lastReturnLogAt = now;
            sendLogEvent({ type: "return" }, false);
        }
    }
});

document.addEventListener("click", (e) => {
    const icon = e.target.closest(".desktop-icons-container .icon");
    if (icon) {
        const label = icon.querySelector("span")?.innerText?.trim() || "icon";
        const category = icon.dataset.category || "";
        const onclickAttr = icon.getAttribute("onclick") || "";
        const urlMatch = onclickAttr.match(/https?:\/\/[^')]+/);
        const winMatch = onclickAttr.match(/openWindow\('([^']+)'\)/);
        const target = urlMatch ? urlMatch[0] : (winMatch ? `window:${winMatch[1]}` : "");

        sendLogEvent({ type: "click", label, category, target }, false);
        return;
    }

    const startLink = e.target.closest("#start-links a, .start-links a, #window-secret a");
    if (startLink) {
        sendLogEvent({
            type: "click",
            label: startLink.innerText.trim() || "link",
            category: "link",
            target: startLink.href || ""
        }, false);
    }
});

function renderDailyMood() {
    const moodBadge = document.getElementById('daily-mood-badge');
    if (moodBadge && DAILY_MOOD) {
        moodBadge.innerText = `mood: ${DAILY_MOOD}`;
    }
}

let doodleIndex = 0;
const polaroidImg = document.getElementById('polaroid-img');
const polaroidCaption = document.getElementById('polaroid-caption');

function applyDoodleSlot(index) {
    if (!DOODLE_GALLERY.length) return;
    doodleIndex = ((index % DOODLE_GALLERY.length) + DOODLE_GALLERY.length) % DOODLE_GALLERY.length;
    const item = DOODLE_GALLERY[doodleIndex];
    if (polaroidImg && item.src) {
        polaroidImg.src = item.src;
    }
    if (polaroidCaption && item.caption) {
        polaroidCaption.innerText = item.caption;
    }
}

function switchFolder(folderName) {
    const tabs = document.querySelectorAll('.folder-btn');
    const icons = document.querySelectorAll('.desktop-icons-container .icon');

    tabs.forEach((tab) => {
        tab.classList.toggle('active', tab.dataset.folder === folderName);
    });

    icons.forEach((icon) => {
        const matches = folderName === 'all' || icon.dataset.category === folderName;
        icon.classList.toggle('hidden', !matches);
    });
}

const notepadWindow = document.getElementById('window-notepad');
const notepadTextarea = document.getElementById('notepad-textarea');
const notepadSecretToast = document.getElementById('notepad-secret-toast');
const notepadWordCount = document.getElementById('notepad-word-count');
const notepadSaveBtn = document.getElementById('notepad-save-btn');
const notepadCopyBtn = document.getElementById('notepad-copy-btn');
const notepadClearBtn = document.getElementById('notepad-clear-btn');

const triggeredNotepadKeys = new Set();
let activeSecretTheme = null;
let notepadToastTimer = null;

function getTextStats(text) {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    return { words, chars };
}

function updateNotepadStats() {
    if (!notepadTextarea || !notepadWordCount) return;
    const { words, chars } = getTextStats(notepadTextarea.value);
    const wordLabel = words === 1 ? "1 word" : `${words} words`;
    const charLabel = chars === 1 ? "1 char" : `${chars} chars`;
    notepadWordCount.innerText = `${wordLabel} • ${charLabel}`;
}

function applySecretTheme(themeClass) {
    if (!notepadTextarea || !notepadWindow) return;
    notepadSecrets.forEach((s) => {
        notepadTextarea.classList.remove(`tint-${s.themeClass}`);
        notepadWindow.classList.remove(`glow-${s.themeClass}`);
    });
    if (themeClass) {
        notepadTextarea.classList.add(`tint-${themeClass}`);
        notepadWindow.classList.add(`glow-${themeClass}`);
    }
}

function showNotepadBanner(message, durationMs = 4000) {
    if (!notepadSecretToast) return;
    notepadSecretToast.innerText = message;
    notepadSecretToast.classList.remove('hidden');
    clearTimeout(notepadToastTimer);
    notepadToastTimer = setTimeout(() => {
        notepadSecretToast.classList.add('hidden');
        activeSecretTheme = null;
        applySecretTheme(null);
    }, durationMs);
}

function sendNotepadActionToDiscord(actionLabel, textSnapshot) {
    const { words, chars } = getTextStats(textSnapshot);
    const visitor = getVisitorInfo(false);
    const tag = visitor.isOwner ? "[ME] " : "";
    const preview = textSnapshot.trim()
        ? (textSnapshot.length > 1200 ? `${textSnapshot.slice(0, 1200)}…` : textSnapshot)
        : "(empty)";

    fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            content: `📝 **${tag}Notepad ${actionLabel}** (\`${visitor.id}\`, ${words} words, ${chars} chars)\n\`\`\`\n${preview.replace(/```/g, "'''")}\n\`\`\``
        })
    }).catch((err) => {
        console.error("Notify API error:", err);
    });
}

if (notepadTextarea) {
    const savedDraft = localStorage.getItem(NOTEPAD_STORAGE_KEY);
    if (savedDraft !== null) {
        notepadTextarea.value = savedDraft;
    }
    updateNotepadStats();

    notepadTextarea.addEventListener('input', () => {
        updateNotepadStats();
        const lowerValue = notepadTextarea.value.toLowerCase();

        notepadSecrets.forEach((secret) => {
            const hasWord = lowerValue.includes(secret.keyword);
            if (hasWord && !triggeredNotepadKeys.has(secret.keyword)) {
                triggeredNotepadKeys.add(secret.keyword);
                activeSecretTheme = secret.themeClass;
                applySecretTheme(activeSecretTheme);
                showNotepadBanner(secret.message, 4500);
            } else if (!hasWord && triggeredNotepadKeys.has(secret.keyword)) {
                triggeredNotepadKeys.delete(secret.keyword);
                if (activeSecretTheme === secret.themeClass) {
                    activeSecretTheme = null;
                    applySecretTheme(null);
                }
            }
        });
    });
}

if (notepadSaveBtn && notepadTextarea) {
    notepadSaveBtn.addEventListener('click', () => {
        const currentText = notepadTextarea.value;
        localStorage.setItem(NOTEPAD_STORAGE_KEY, currentText);
        showNotepadBanner("💾 Saved note", 3000);
        sendNotepadActionToDiscord("Saved", currentText);
    });
}

if (notepadCopyBtn && notepadTextarea) {
    notepadCopyBtn.addEventListener('click', async () => {
        const currentText = notepadTextarea.value;
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(currentText);
            } else {
                notepadTextarea.select();
                document.execCommand("copy");
            }
            showNotepadBanner("📋 Copied note!", 3000);
        } catch (err) {
            showNotepadBanner("📋  (clipboard blocked on device)", 3000);
        }
        sendNotepadActionToDiscord("Copied", currentText);
    });
}

if (notepadClearBtn && notepadTextarea) {
    notepadClearBtn.addEventListener('click', () => {
        const previousText = notepadTextarea.value;
        notepadTextarea.value = "";
        localStorage.removeItem(NOTEPAD_STORAGE_KEY);
        triggeredNotepadKeys.clear();
        activeSecretTheme = null;
        applySecretTheme(null);
        updateNotepadStats();
        showNotepadBanner("🧹 Cleared note!", 3000);
        sendNotepadActionToDiscord("Cleared", previousText);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    syncOwnerFlagFromUrl();
    switchFolder('18plus');
    renderDailyMood();
    applyDoodleSlot(0);
    updateNotepadStats();
    logVisit();
});

const avatarBtn = document.getElementById('user-avatar');
const passInput = document.getElementById('password-input');
const loginBtn = document.getElementById('login-btn');

avatarBtn.addEventListener('click', () => alert(PASSWORD_HINT));

loginBtn.addEventListener('click', () => {
    if (passInput.value.toLowerCase() === CORRECT_PASSWORD) {
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('desktop').classList.remove('hidden');
        resetIdleTimers();

        setTimeout(() => {
            const systemAlert = document.getElementById('system-alert');
            if (systemAlert) {
                systemAlert.classList.remove('hidden');
            }
        }, 2000);
    } else {
        document.getElementById('login-error').style.opacity = 1;
        passInput.value = "";
    }
});

let clickCount = 0;
let clickTimer = null;
const gameBGM = document.getElementById('game-bgm');

function openWindow(id) {
    const win = document.getElementById(id);
    win.classList.remove('hidden');

    const allWindows = document.querySelectorAll('.window');
    allWindows.forEach((w) => {
        w.style.zIndex = 100;
    });
    win.style.zIndex = 101;

    if (id === 'window-game') {
        if (!gameActive) {
            initGame();
            resetIdleTimers();
        }
        if (gameBGM) {
            gameBGM.currentTime = 0;
            gameBGM.play().catch(() => {});
        }
    }

    trackClicks();
}

function closeWindow(id) {
    document.getElementById(id).classList.add('hidden');
    if (id === 'window-game') {
        gameActive = false;
        cancelAnimationFrame(gameLoop);
        resetIdleTimers();

        if (gameBGM) {
            gameBGM.pause();
            gameBGM.currentTime = 0;
        }
    }
}

function trackClicks() {
    clickCount++;
    clearTimeout(clickTimer);

    if (clickCount >= 5) {
        triggerLiminalError();
        clickCount = 0;
    }

    clickTimer = setTimeout(() => {
        clickCount = 0;
    }, 2000);
}

function triggerLiminalError() {
    const errorWin = document.getElementById('error-message');
    const errorTxt = document.getElementById('error-text');
    const randomMsg = liminalMessages[Math.floor(Math.random() * liminalMessages.length)];

    errorTxt.innerText = randomMsg;
    errorWin.classList.remove('hidden');
    errorWin.style.zIndex = 999;
}

const windows = document.querySelectorAll('.window');

windows.forEach((win) => {
    const titleBar = win.querySelector('.drag-handle');
    if (!titleBar) return;

    let isDragging = false;
    let startX, startY, initialX, initialY;

    titleBar.addEventListener('mousedown', dragStart);
    document.addEventListener('mousemove', dragMove);
    document.addEventListener('mouseup', dragEnd);

    titleBar.addEventListener('touchstart', (e) => dragStart(e.touches[0]), { passive: false });
    document.addEventListener('touchmove', (e) => {
        if (isDragging) e.preventDefault();
        if (e.touches[0]) dragMove(e.touches[0]);
    }, { passive: false });
    document.addEventListener('touchend', dragEnd);

    function dragStart(e) {
        if (e.target.classList.contains('close-btn')) return;

        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        initialX = win.offsetLeft;
        initialY = win.offsetTop;

        document.querySelectorAll('.window').forEach((w) => {
            w.style.zIndex = 100;
        });
        win.style.zIndex = 101;
    }

    function dragMove(e) {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        win.style.left = `${initialX + dx}px`;
        win.style.top = `${initialY + dy}px`;
    }

    function dragEnd() {
        isDragging = false;
    }
});

// Start menu & avatar multi-tap Easter egg
document.getElementById('start-btn').addEventListener('click', () => {
    const menu = document.getElementById('start-menu');
    menu.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
    if (!e.target.closest('#start-btn') && !e.target.closest('#start-menu')) {
        document.getElementById('start-menu').classList.add('hidden');
    }
});

const startAvatar = document.getElementById('start-avatar');
const startAvatarBubble = document.getElementById('start-avatar-bubble');
let startAvatarTaps = 0;
let startAvatarResetTimer = null;
let startBubbleHideTimer = null;

function showStartAvatarMessage(text) {
    if (!startAvatarBubble) return;
    startAvatarBubble.innerText = text;
    startAvatarBubble.classList.remove('hidden');
    clearTimeout(startBubbleHideTimer);
    startBubbleHideTimer = setTimeout(() => {
        startAvatarBubble.classList.add('hidden');
    }, 3500);
}

if (startAvatar) {
    startAvatar.addEventListener('click', (e) => {
        e.stopPropagation();
        startAvatarTaps++;

        clearTimeout(startAvatarResetTimer);
        startAvatarResetTimer = setTimeout(() => {
            startAvatarTaps = 0;
        }, 4000);

        if (startAvatarTaps === 3) {
            showStartAvatarMessage("careful!! ur gonna rub the frost right off my pfp ><");
        } else if (startAvatarTaps === 5) {
            showStartAvatarMessage("ok okayyyyy I see u poking around :3");
        } else if (startAvatarTaps === 7) {
            showStartAvatarMessage(">:( hey! That's starting to hurt...");
            startAvatarTaps = 0;
        }
    });
}

const clock = document.getElementById('clock');
const glitchTimes = ["00:00 AM", "3:33 AM", "10:21 AM"];
let isGlitching = false;

clock.addEventListener('click', () => {
    if (isGlitching) {
        openWindow('window-secret');
    }
});

function updateClock() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    minutes = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minutes} ${ampm}`;
}

setInterval(() => {
    if (Math.random() < 0.1) {
        isGlitching = true;
        const randomGlitch = glitchTimes[Math.floor(Math.random() * glitchTimes.length)];
        clock.innerText = randomGlitch;
        clock.style.color = "#D3E0E9";

        setTimeout(() => {
            isGlitching = false;
            clock.innerText = updateClock();
            clock.style.color = "#EEF2F5";
        }, 1000);
    } else if (!isGlitching) {
        clock.innerText = updateClock();
    }
}, 1000);

// Vertical jump game
let gameLoop;
const player = { x: 102, y: 150, width: 115, height: 140, vy: 0 };
let platforms = [];
let items = [];
const gravity = 0.09;
const jumpPower = -3.9;
let score = 0;
let lives = 3;
let gameActive = false;
let gameStarted = false;
let mouseX = 160;

const gameContainer = document.getElementById('game-container');

gameContainer.addEventListener('mousedown', startGameHandler);
gameContainer.addEventListener('touchstart', startGameHandler, { passive: true });

function startGameHandler() {
    if (gameActive && !gameStarted) {
        gameStarted = true;
        player.vy = jumpPower;
        document.getElementById('start-overlay').classList.add('hidden');
    }
}

gameContainer.addEventListener('mousemove', (e) => {
    const rect = gameContainer.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
});

gameContainer.addEventListener('touchmove', (e) => {
    if (!e.touches[0]) return;
    const rect = gameContainer.getBoundingClientRect();
    mouseX = e.touches[0].clientX - rect.left;
}, { passive: true });

function initGame() {
    platforms.forEach((p) => {
        if (p.element) p.element.remove();
    });
    items.forEach((i) => {
        if (i.element) i.element.remove();
    });
    platforms = [];
    items = [];
    score = 0;
    lives = 3;

    player.y = 150;
    player.x = 102;
    player.vy = 0;

    updateHearts();
    document.getElementById('score-display').innerText = `Score: ${score}`;
    document.getElementById('game-over-screen').classList.add('hidden');
    document.getElementById('start-overlay').classList.remove('hidden');

    platforms.push({ x: 108, y: 315, element: null });

    for (let i = 1; i <= 4; i++) {
        platforms.push({ x: Math.random() * 200, y: 315 - (i * 75), element: null });
    }
    renderGameObjects();

    gameActive = true;
    gameStarted = false;
    cancelAnimationFrame(gameLoop);
    updateGame();
}

function updateGame() {
    if (!gameActive) return;

    if (gameStarted) {
        player.vy += gravity;
        player.y += player.vy;

        const playerCenter = player.x + (player.width / 2);
        let dx = mouseX - playerCenter;

        if (dx > 160) dx -= 320;
        if (dx < -160) dx += 320;

        player.x += dx * 0.08;

        const currentCenter = player.x + (player.width / 2);
        if (currentCenter < 0) {
            player.x += 320;
        } else if (currentCenter > 320) {
            player.x -= 320;
        }

        if (player.vy > 0) {
            const preciseCenter = player.x + (player.width / 2);
            const feetY = player.y + player.height - 12;

            platforms.forEach((plat) => {
                if (
                    preciseCenter > plat.x + 8 &&
                    preciseCenter < plat.x + 97 &&
                    feetY > plat.y + 8 &&
                    feetY < plat.y + 28 + player.vy
                ) {
                    player.vy = jumpPower;

                    if (plat.element) {
                        plat.element.classList.add('platform-bounce');
                        setTimeout(() => {
                            if (plat.element) plat.element.classList.remove('platform-bounce');
                        }, 150);
                    }
                }
            });
        }

        const itemGrabCenter = player.x + (player.width / 2);
        items.forEach((item) => {
            if (
                item.element &&
                itemGrabCenter > item.x - 16 &&
                itemGrabCenter < item.x + 50 &&
                player.y + player.height - 15 > item.y &&
                player.y + 20 < item.y + 34
            ) {
                player.vy = -7.2;
                score += 500;

                item.element.remove();
                item.element = null;
            }
        });

        if (player.y < 110) {
            const diff = 110 - player.y;
            player.y = 110;
            score += Math.floor(diff);
            document.getElementById('score-display').innerText = `Score: ${score}`;

            platforms.forEach((plat) => {
                plat.y += diff;
            });
            items.forEach((item) => {
                item.y += diff;
            });

            platforms = platforms.filter((plat) => {
                if (plat.y > 380) {
                    if (plat.element) plat.element.remove();
                    return false;
                }
                return true;
            });

            items = items.filter((item) => {
                if (!item.element) return false;
                if (item.y > 380) {
                    item.element.remove();
                    return false;
                }
                return true;
            });

            while (platforms.length < 5) {
                const lastY = platforms[platforms.length - 1]?.y || 0;
                const newPlatX = Math.random() * 200;
                const newPlatY = lastY - (Math.random() * 15 + 70);

                platforms.push({ x: newPlatX, y: newPlatY, element: null });

                if (Math.random() < 0.2) {
                    items.push({ x: newPlatX + 35, y: newPlatY - 34, element: null });
                }
            }
            renderGameObjects();
        }

        if (player.y > 360) {
            lives--;
            updateHearts();

            if (lives > 0) {
                gameStarted = false;
                document.getElementById('start-overlay').classList.remove('hidden');

                player.y = 150;
                player.vy = 0;
                platforms.push({ x: Math.max(0, Math.min(215, player.x + 5)), y: 315, element: null });
                renderGameObjects();
            } else {
                gameActive = false;

                const gameOverScreen = document.getElementById('game-over-screen');
                const msgDisplay = document.getElementById('game-over-msg');
                const highScoreDisplay = document.getElementById('high-score-display');

                const savedHighScore = Number(localStorage.getItem('jumpHighScore') || 0);

                if (score > savedHighScore) {
                    localStorage.setItem('jumpHighScore', score);
                    msgDisplay.innerText = "New High Score! 💖";
                    highScoreDisplay.innerText = `You scored: ${score}`;
                } else {
                    msgDisplay.innerText = "Good try!";
                    highScoreDisplay.innerText = `Score: ${score} | High Score: ${savedHighScore}`;
                }

                gameOverScreen.classList.remove('hidden');
            }
        }
    }

    const playerEl = document.getElementById('game-player-el');
    playerEl.style.left = `${player.x}px`;
    playerEl.style.top = `${player.y}px`;

    platforms.forEach((plat) => {
        if (plat.element) {
            plat.element.style.top = `${plat.y}px`;
            plat.element.style.left = `${plat.x}px`;
        }
    });

    items.forEach((item) => {
        if (item.element) {
            item.element.style.top = `${item.y}px`;
            item.element.style.left = `${item.x}px`;
        }
    });

    gameLoop = requestAnimationFrame(updateGame);
}

function renderGameObjects() {
    const platContainer = document.getElementById('platforms-container');
    platforms.forEach((plat) => {
        if (!plat.element) {
            const el = document.createElement('div');
            el.className = 'game-platform';
            platContainer.appendChild(el);
            plat.element = el;
        }
    });

    const itemContainer = document.getElementById('items-container');
    items.forEach((item) => {
        if (!item.element) {
            const el = document.createElement('div');
            el.className = 'game-item';
            itemContainer.appendChild(el);
            item.element = el;
        }
    });
}

function updateHearts() {
    const heartsContainer = document.getElementById('health-bar');
    heartsContainer.innerHTML = '';
    for (let i = 0; i < lives; i++) {
        const img = document.createElement('img');
        img.src = 'hrt.png';
        img.className = 'heart-icon';
        heartsContainer.appendChild(img);
    }
}

window.restartGame = initGame;

// Idle desktop whisper & screensaver
let whisperTimeout;
let screensaverTimeout;
const idleWhisperEl = document.getElementById('idle-whisper');
const screensaver = document.getElementById('screensaver');
const logo = document.getElementById('bounce-logo');

let x = 0;
let y = 0;
let dx = 2;
let dy = 2;
let animationFrame;

function showIdleWhisper() {
    const desktop = document.getElementById('desktop');
    if (!idleWhisperEl || !desktop || desktop.classList.contains('hidden') || gameActive) return;

    const randomWhisper = idleWhispers[Math.floor(Math.random() * idleWhispers.length)];
    idleWhisperEl.innerText = randomWhisper;
    idleWhisperEl.classList.remove('hidden');
}

function resetIdleTimers() {
    clearTimeout(whisperTimeout);
    clearTimeout(screensaverTimeout);

    if (idleWhisperEl) {
        idleWhisperEl.classList.add('hidden');
    }

    screensaver.classList.add('hidden');
    cancelAnimationFrame(animationFrame);

    if (gameActive) return;

    whisperTimeout = setTimeout(showIdleWhisper, 15000);
    screensaverTimeout = setTimeout(showScreensaver, 30000);
}

function showScreensaver() {
    if (idleWhisperEl) {
        idleWhisperEl.classList.add('hidden');
    }
    screensaver.classList.remove('hidden');
    x = Math.random() * (window.innerWidth - 80);
    y = Math.random() * (window.innerHeight - 80);
    animateLogo();
}

function animateLogo() {
    if (x + 80 >= window.innerWidth || x <= 0) dx = -dx;
    if (y + 80 >= window.innerHeight || y <= 0) dy = -dy;
    x += dx;
    y += dy;
    logo.style.left = `${x}px`;
    logo.style.top = `${y}px`;
    animationFrame = requestAnimationFrame(animateLogo);
}

['mousemove', 'touchstart', 'click', 'scroll', 'keydown'].forEach((evt) => {
    document.addEventListener(evt, resetIdleTimers);
});

// Doodle canvas
const canvas = document.getElementById('doodle-canvas');
const ctx = canvas.getContext('2d');
let isDrawing = false;

ctx.fillStyle = "white";
ctx.fillRect(0, 0, canvas.width, canvas.height);

function getCoordinates(e) {
    const rect = canvas.getBoundingClientRect();
    const touchPoint = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    const clientX = typeof e.clientX === 'number' ? e.clientX : touchPoint?.clientX ?? rect.left;
    const clientY = typeof e.clientY === 'number' ? e.clientY : touchPoint?.clientY ?? rect.top;
    return {
        x: clientX - rect.left,
        y: clientY - rect.top
    };
}

function startDrawing(e) {
    isDrawing = true;
    const coords = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    e.preventDefault();
}

function draw(e) {
    if (!isDrawing) return;
    const color = document.getElementById('brush-color').value;
    const coords = getCoordinates(e);

    ctx.lineTo(coords.x, coords.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
    e.preventDefault();
}

function stopDrawing() {
    isDrawing = false;
    ctx.closePath();
}

canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseout', stopDrawing);

canvas.addEventListener('touchstart', startDrawing, { passive: false });
canvas.addEventListener('touchmove', draw, { passive: false });
canvas.addEventListener('touchend', stopDrawing);

function clearCanvas() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    document.getElementById('draw-status').style.display = 'none';
    document.getElementById('submit-doodle-btn').innerText = "Send to Kitti!";
}

async function submitDrawing() {
    const btn = document.getElementById('submit-doodle-btn');
    btn.innerText = "Sending...";

    const imageBase64 = canvas.toDataURL('image/png');

    try {
        const response = await fetch('/api/doodle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: imageBase64 })
        });

        if (response.ok) {
            document.getElementById('draw-status').style.display = 'block';
            document.getElementById('draw-status').innerText = "Drawing sent! 💖";
            btn.innerText = "Sent!";
            setTimeout(clearCanvas, 3000);
        } else {
            document.getElementById('draw-status').innerText = "Error sending 😢";
            document.getElementById('draw-status').style.display = 'block';
            btn.innerText = "Try Again";
        }
    } catch (error) {
        console.error('Error:', error);
    }
}

// Polaroid widget
const polaroid = document.getElementById('polaroid-widget');
const resizeBtn = document.getElementById('resize-polaroid-btn');

resizeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (polaroid.classList.contains('polaroid-small')) {
        polaroid.classList.remove('polaroid-small');
        polaroid.classList.add('polaroid-large');
    } else {
        polaroid.classList.remove('polaroid-large');
        polaroid.classList.add('polaroid-small');
    }
});

let isDraggingPol = false;
let polMoved = false;
let startXPol, startYPol, initialXPol, initialYPol;

function dragStartPol(e) {
    if (e.target === resizeBtn) return;
    isDraggingPol = true;
    polMoved = false;

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    startXPol = clientX;
    startYPol = clientY;

    const rect = polaroid.getBoundingClientRect();
    initialXPol = rect.left;
    initialYPol = rect.top;

    polaroid.style.right = 'auto';
    polaroid.style.bottom = 'auto';
    polaroid.style.left = `${initialXPol}px`;
    polaroid.style.top = `${initialYPol}px`;

    polaroid.style.transition = 'none';
    polaroid.style.zIndex = 110;
}

function dragMovePol(e) {
    if (!isDraggingPol) return;
    e.preventDefault();

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    const dx = clientX - startXPol;
    const dy = clientY - startYPol;

    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        polMoved = true;
    }

    polaroid.style.left = `${initialXPol + dx}px`;
    polaroid.style.top = `${initialYPol + dy}px`;
}

function dragEndPol() {
    if (!isDraggingPol) return;
    isDraggingPol = false;

    if (!polMoved && DOODLE_GALLERY.length > 1) {
        applyDoodleSlot(doodleIndex + 1);
    }

    polaroid.style.zIndex = 50;
    polaroid.style.transition = 'width 0.3s ease, height 0.3s ease';
}

polaroid.addEventListener('mousedown', dragStartPol);
document.addEventListener('mousemove', dragMovePol);
document.addEventListener('mouseup', dragEndPol);

polaroid.addEventListener('touchstart', dragStartPol, { passive: false });
document.addEventListener('touchmove', dragMovePol, { passive: false });
document.addEventListener('touchend', dragEndPol);

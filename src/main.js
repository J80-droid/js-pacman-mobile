"use strict";

/**
 * J's PAC-MAN - Main Entry Point
 * Initializes game and sets up event listeners
 */

import './styles/index.css';
import { Game } from './game/Game.js';
import { soundManager } from './game/SoundManager.js';

console.log('🚀 J\'s PAC-MAN V3.1 - SW Network First - LIVE');
import { statsTracker, ACHIEVEMENTS } from './game/StatsTracker.js';
import { gsap } from 'gsap';

// Wait for DOM to be ready
document.addEventListener('DOMContentLoaded', () => {
    // Get canvas and initialize game
    const canvas = document.getElementById('game-canvas');
    const game = new Game(canvas);
    const isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    // Get DOM elements
    const elements = {
        score: document.getElementById('score'),
        highScore: document.getElementById('high-score'),
        level: document.getElementById('level'),
        lives: document.getElementById('lives'),
        overlay: document.getElementById('game-overlay'),
        overlayTitle: document.getElementById('overlay-title'),
        overlayMessage: document.getElementById('overlay-message'),
        attractScreen: document.getElementById('attract-screen'),
        startInstruction: document.getElementById('attract-action'),
        levelInfo: document.getElementById('level-info'),
        levelName: document.getElementById('level-name'),
        levelSubtitle: document.getElementById('level-subtitle'),
        swipeHint: document.getElementById('swipe-hint'),
        gameContainer: document.getElementById('game-container'),
        gameButton: document.getElementById('game-button'),
        settingsModal: document.getElementById('settings-modal') // Added to elements for GSAP
    };

    game.setElements(elements);

    // --- Keyboard Controls ---
    window.addEventListener('keydown', (e) => {
        // Initialize audio on first interaction
        soundManager.init();

        const keyMap = {
            'ArrowUp': 'UP',
            'ArrowDown': 'DOWN',
            'ArrowLeft': 'LEFT',
            'ArrowRight': 'RIGHT',
            'w': 'UP',
            'W': 'UP',
            's': 'DOWN',
            'S': 'DOWN',
            'a': 'LEFT',
            'A': 'LEFT',
            'd': 'RIGHT',
            'D': 'RIGHT'
        };

        const direction = keyMap[e.key];
        if (direction && game.state === 'playing') {
            e.preventDefault();
            game.handleInput(direction);
        }

        // Space/Enter to start or pause
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleStart();
        }

        // Pause with Escape or P
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
            e.preventDefault();
            if (game.state === 'playing' || game.state === 'paused') {
                game.handleButtonClick();
            }
        }
    });

    // --- Mobile Touch Controller ---
    // Fresh rebuild: Single document-level handler for reliable swipe detection
    class TouchController {
        constructor(targetElement, gameInstance) {
            this.target = targetElement;
            this.game = gameInstance;
            this.touchStartX = 0;
            this.touchStartY = 0;
            this.touchStartTime = 0;
            this.isTracking = false;
            this.lastTapTime = 0;
            this.SWIPE_THRESHOLD = 30;
            this.TAP_THRESHOLD = 200; // ms for tap detection
            this.DOUBLE_TAP_THRESHOLD = 400; // ms between taps
            this.init();
        }

        init() {
            // Single document-level handler prevents overlay interference
            document.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false });
            document.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
            document.addEventListener('touchend', this.onTouchEnd.bind(this), { passive: false });
            document.addEventListener('touchcancel', this.onTouchCancel.bind(this), { passive: false });

            console.log('🎮 TouchController initialized');
        }

        isInsideGameArea(touch) {
            // Get game container bounds (scaled)
            const container = document.getElementById('game-container');
            if (!container) return false;

            const rect = container.getBoundingClientRect();
            return touch.clientX >= rect.left &&
                touch.clientX <= rect.right &&
                touch.clientY >= rect.top &&
                touch.clientY <= rect.bottom;
        }

        isInteractiveElement(target) {
            // Allow clicks on buttons, links, inputs, settings
            const interactiveSelectors = 'button, a, input, select, label, .tab-btn, .modal-close, .settings-toggle-inline';
            return target.closest(interactiveSelectors) !== null;
        }

        onTouchStart(e) {
            const touch = e.touches[0];

            // Initialize audio on first touch
            soundManager.init();

            // Allow interactive elements to work normally
            if (this.isInteractiveElement(e.target)) {
                return;
            }

            // Check if touch is in game area or attract screen
            const attractScreen = document.getElementById('attract-screen');
            const isOnAttractScreen = attractScreen && !attractScreen.classList.contains('hidden') && attractScreen.contains(e.target);
            const isInGameArea = this.isInsideGameArea(touch);

            if (isInGameArea || isOnAttractScreen) {
                e.preventDefault();
                this.touchStartX = touch.clientX;
                this.touchStartY = touch.clientY;
                this.touchStartTime = Date.now();
                this.isTracking = true;
            }
        }

        onTouchMove(e) {
            if (this.isTracking) {
                e.preventDefault();
            }
        }

        onTouchEnd(e) {
            if (!this.isTracking) return;

            const touch = e.changedTouches[0];
            const diffX = touch.clientX - this.touchStartX;
            const diffY = touch.clientY - this.touchStartY;
            const touchDuration = Date.now() - this.touchStartTime;
            const currentTime = Date.now();

            // Check for tap (for starting game on attract screen)
            const isTap = Math.abs(diffX) < 10 && Math.abs(diffY) < 10 && touchDuration < this.TAP_THRESHOLD;

            if (isTap) {
                // Handle double-tap for pause
                if (currentTime - this.lastTapTime < this.DOUBLE_TAP_THRESHOLD) {
                    console.log('📱 Double tap detected');
                    this.game.handleDoubleTap();
                    this.lastTapTime = 0;
                } else {
                    this.lastTapTime = currentTime;

                    // Single tap on attract screen starts game
                    const attractScreen = document.getElementById('attract-screen');
                    if (attractScreen && !attractScreen.classList.contains('hidden')) {
                        console.log('📱 Tap on attract screen - starting game');
                        this.game.handleButtonClick();
                    }
                }
            } else {
                // Handle swipe
                let direction = null;

                if (Math.abs(diffX) > Math.abs(diffY)) {
                    // Horizontal swipe
                    if (Math.abs(diffX) > this.SWIPE_THRESHOLD) {
                        direction = diffX > 0 ? 'RIGHT' : 'LEFT';
                    }
                } else {
                    // Vertical swipe
                    if (Math.abs(diffY) > this.SWIPE_THRESHOLD) {
                        direction = diffY > 0 ? 'DOWN' : 'UP';
                    }
                }

                if (direction && this.game.state === 'playing') {
                    console.log('📱 Swipe:', direction);
                    this.game.handleInput(direction);

                    // Haptic feedback
                    if (this.game.hapticsEnabled && navigator.vibrate) {
                        navigator.vibrate(10);
                    }
                }
            }

            this.reset();
        }

        onTouchCancel() {
            this.reset();
        }

        reset() {
            this.touchStartX = 0;
            this.touchStartY = 0;
            this.touchStartTime = 0;
            this.isTracking = false;
        }
    }

    // Initialize touch controller for mobile
    const touchController = new TouchController(canvas, game);

    // Set device-specific instruction
    if (isMobile && elements.startInstruction) {
        elements.startInstruction.textContent = 'TAP SCREEN';
    }

    // --- Button Click ---
    const handleStart = () => {
        soundManager.init();
        game.handleButtonClick();

        // Hide swipe hint after first game start
        if (elements.swipeHint) {
            elements.swipeHint.classList.add('hidden');
        }
    };

    elements.gameButton.addEventListener('click', handleStart);

    // Attract screen click/tap
    elements.attractScreen.addEventListener('click', () => {
        if (game.state === 'attract') {
            handleStart();
        }
    });

    // --- Responsive Scaling ---
    const handleResize = () => {
        const container = elements.gameContainer;
        const wrapper = container.parentElement;

        if (!wrapper) return;

        const maxWidth = wrapper.clientWidth * 0.98;
        const maxHeight = window.innerHeight * 0.80;  // Increased from 55% to 80%

        const scaleX = maxWidth / canvas.width;
        const scaleY = maxHeight / canvas.height;
        const scale = Math.min(scaleX, scaleY, 2.5);  // Increased max scale from 1.5x to 2.5x

        container.style.transform = `scale(${scale})`;
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    // --- Prevent context menu on long press (mobile) ---
    document.addEventListener('contextmenu', (e) => {
        if (e.target === canvas) {
            e.preventDefault();
        }
    });

    // --- Detect mobile and show swipe hint ---
    if (!isMobile && elements.swipeHint) {
        elements.swipeHint.classList.add('hidden');
    }

    // --- Visibility change - pause when hidden ---
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && game.state === 'playing') {
            game.setState('paused');
        }
    });

    // --- Settings Modal Logic ---
    const settingsModal = document.getElementById('settings-modal');
    const settingsToggle = document.getElementById('settings-toggle');
    const modalClose = document.getElementById('modal-close');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    const soundToggle = document.getElementById('sound-toggle');
    const retroAudioToggle = document.getElementById('retro-audio-toggle');
    const hapticToggle = document.getElementById('haptic-toggle');
    const sirenToggle = document.getElementById('siren-toggle');
    const mazeToggle = document.getElementById('maze-toggle');
    const telegraphToggle = document.getElementById('telegraph-toggle');
    const resetBtn = document.getElementById('reset-progress');

    // Advanced Settings Toggles
    const aiToggle = document.getElementById('ai-toggle');
    const intermissionToggle = document.getElementById('intermission-toggle');
    const confettiToggle = document.getElementById('confetti-toggle');
    const scoreAnimToggle = document.getElementById('score-anim-toggle');

    // Stats display
    const statsDisplay = document.getElementById('stats-display');

    // Initialize state from localStorage
    const sirenEnabled = localStorage.getItem('pacmanSiren') === 'true';
    const mazesEnabled = localStorage.getItem('pacmanMazes') === 'true';
    const telegraphEnabled = localStorage.getItem('pacmanTelegraph') === 'true';

    soundManager.sirenEnabled = sirenEnabled;
    game.dynamicMazesEnabled = mazesEnabled;
    game.wallTelegraphEnabled = telegraphEnabled;

    if (sirenToggle) sirenToggle.checked = sirenEnabled;
    if (mazeToggle) mazeToggle.checked = mazesEnabled;
    if (telegraphToggle) telegraphToggle.checked = telegraphEnabled;

    // Initialize Neon & Tilt
    const neonEnabled = localStorage.getItem('pacmanNeon') !== 'false';
    const tiltEnabled = localStorage.getItem('pacmanTilt') === 'true'; // Default OFF
    const neonToggle = document.getElementById('neon-toggle');
    const tiltToggle = document.getElementById('tilt-toggle');
    const gameWrapper = document.querySelector('.game-wrapper');

    if (neonToggle) neonToggle.checked = neonEnabled;
    if (tiltToggle) tiltToggle.checked = tiltEnabled;

    if (neonEnabled) gameWrapper.classList.add('neon-mode');

    // 3D Tilt Logic
    let isTiltActive = tiltEnabled;
    const handleTilt = (e) => {
        if (!isTiltActive) {
            gameWrapper.style.transform = 'none';
            return;
        }
        const x = (e.clientX / window.innerWidth - 0.5) * 2; // -1 to 1
        const y = (e.clientY / window.innerHeight - 0.5) * 2;

        // Tilt range: +/- 10 degrees
        gameWrapper.style.transform = `perspective(1000px) rotateX(${-y * 5}deg) rotateY(${x * 5}deg)`;
    };

    if (isTiltActive) {
        window.addEventListener('mousemove', handleTilt);
    }

    if (neonToggle) {
        neonToggle.addEventListener('change', (e) => {
            const enabled = e.target.checked;
            localStorage.setItem('pacmanNeon', enabled);
            gameWrapper.classList.toggle('neon-mode', enabled);
        });
    }

    if (tiltToggle) {
        tiltToggle.addEventListener('change', (e) => {
            const enabled = e.target.checked;
            isTiltActive = enabled;
            localStorage.setItem('pacmanTilt', enabled);
            if (enabled) {
                window.addEventListener('mousemove', handleTilt);
            } else {
                window.removeEventListener('mousemove', handleTilt);
                gameWrapper.style.transform = 'none';
            }
        });
    }

    // Level Progression Logic
    const levelModeSelect = document.getElementById('level-mode');
    const startLevelInput = document.getElementById('start-level');
    const manualLevelContainer = document.getElementById('manual-level-container');

    const savedLevelMode = localStorage.getItem('pacmanLevelMode') || 'sequential';
    const savedStartLevel = parseInt(localStorage.getItem('pacmanStartLevel') || 1);

    if (levelModeSelect) {
        levelModeSelect.value = savedLevelMode;
        if (savedLevelMode === 'manual') manualLevelContainer.classList.remove('hidden');

        // Pass to Game
        game.levelMode = savedLevelMode;
        game.startLevelPreference = savedStartLevel;

        levelModeSelect.addEventListener('change', (e) => {
            const mode = e.target.value;
            localStorage.setItem('pacmanLevelMode', mode);
            game.levelMode = mode;

            if (mode === 'manual') {
                manualLevelContainer.classList.remove('hidden');
            } else {
                manualLevelContainer.classList.add('hidden');
            }
        });
    }

    if (startLevelInput) {
        startLevelInput.value = savedStartLevel;
        startLevelInput.addEventListener('change', (e) => {
            let val = parseInt(e.target.value);
            if (val < 1) val = 1;
            if (val > 10) val = 10;
            e.target.value = val;

            localStorage.setItem('pacmanStartLevel', val);
            game.startLevelPreference = val;
        });
    }

    // Game Modifier Logic
    const gameModifierSelect = document.getElementById('game-modifier');
    const savedModifier = localStorage.getItem('pacmanModifier') || 'NONE';

    if (gameModifierSelect) {
        gameModifierSelect.value = savedModifier;
        game.globalModifier = savedModifier;

        gameModifierSelect.addEventListener('change', (e) => {
            const modifier = e.target.value;
            localStorage.setItem('pacmanModifier', modifier);
            game.globalModifier = modifier;
        });
    }

    // Game Speed Logic
    const gameSpeedSelect = document.getElementById('game-speed');
    const savedSpeed = localStorage.getItem('pacmanGameSpeed') || 'normal';

    // Speed multipliers: slow = 0.7, normal = 1.0, fast = 1.3
    const speedMultipliers = { slow: 0.7, normal: 1.0, fast: 1.3 };

    if (gameSpeedSelect) {
        gameSpeedSelect.value = savedSpeed;
        game.speedMultiplier = speedMultipliers[savedSpeed];

        gameSpeedSelect.addEventListener('change', (e) => {
            const speed = e.target.value;
            localStorage.setItem('pacmanGameSpeed', speed);
            game.speedMultiplier = speedMultipliers[speed];
        });
    }

    // Flashlight Range Logic
    const flashlightRangeSelect = document.getElementById('flashlight-range');
    const savedFlashlightRange = localStorage.getItem('pacmanFlashlightRange') || 'normal';
    const rangeMappings = { narrow: 2.5, normal: 3.5, wide: 5.0 };

    if (flashlightRangeSelect) {
        flashlightRangeSelect.value = savedFlashlightRange;
        game.flashlightRadius = rangeMappings[savedFlashlightRange];

        flashlightRangeSelect.addEventListener('change', (e) => {
            const range = e.target.value;
            localStorage.setItem('pacmanFlashlightRange', range);
            game.flashlightRadius = rangeMappings[range];
        });
    }

    const updateStatsDisplay = () => {
        const statsDisplay = document.getElementById('stats-display');
        const achievementsDisplay = document.getElementById('achievements-display');
        const stats = statsTracker.getStats();

        if (statsDisplay) {
            statsDisplay.innerHTML = `
                <div class="stat-box"><span>Dots Eaten</span><span class="stat-val">${stats.totalDotsEaten}</span></div>
                <div class="stat-box"><span>Ghosts Eaten</span><span class="stat-val">${stats.totalGhostsEaten}</span></div>
                <div class="stat-box"><span>Time Played</span><span class="stat-val">${statsTracker.formatPlayTime()}</span></div>
                <div class="stat-box"><span>Highest Level</span><span class="stat-val">${stats.highestLevel}</span></div>
            `;
        }

        if (achievementsDisplay) {
            const unlocked = statsTracker.getUnlockedAchievements();
            achievementsDisplay.innerHTML = `
                <h3 style="font-size: 0.7rem; margin: 1rem 0;">ACHIEVEMENTS (${unlocked.length}/10)</h3>
                <div class="achievements-grid"></div>
            `;

            const grid = achievementsDisplay.querySelector('.achievements-grid');
            // Use ACHIEVEMENTS from top-level import
            grid.innerHTML = Object.values(ACHIEVEMENTS).map(ach => {
                const isUnlocked = statsTracker.achievements[ach.id];
                return `
                    <div class="achievement-card ${isUnlocked ? 'unlocked' : ''}">
                        <span class="achievement-icon">${ach.icon}</span>
                        <h5>${ach.name}</h5>
                        <p>${ach.description}</p>
                    </div>
                `;
            }).join('');
        }
    };

    // GSAP Modal Animations
    function toggleSettings(forceClose = false) {
        const isOpening = forceClose === false && settingsModal.classList.contains('hidden');

        if (isOpening) {
            if (game.state === 'playing') game.setState('paused');
            settingsModal.classList.remove('hidden');
            updateStatsDisplay();

            // GSAP Entrance
            gsap.fromTo(settingsModal.querySelector('.modal-content'),
                { scale: 0.8, opacity: 0, y: 20 },
                { scale: 1, opacity: 1, y: 0, duration: 0.4, ease: "back.out(1.7)" }
            );

            // Update toggle states
            if (soundToggle) soundToggle.checked = soundManager.enabled;
            if (retroAudioToggle) retroAudioToggle.checked = soundManager.useOriginalSounds;
            if (hapticToggle) hapticToggle.checked = game.hapticsEnabled;
            if (sirenToggle) sirenToggle.checked = localStorage.getItem('pacmanSiren') === 'true';
            if (mazeToggle) mazeToggle.checked = localStorage.getItem('pacmanMazes') === 'true';

            // Advanced Settings Init
            if (aiToggle) aiToggle.checked = game.authenticAIEnabled;
            if (intermissionToggle) intermissionToggle.checked = game.intermissionsEnabled;
            if (confettiToggle) confettiToggle.checked = game.confettiEnabled;
            if (scoreAnimToggle) scoreAnimToggle.checked = game.animatedScoreEnabled;
            if (neonToggle) neonToggle.checked = localStorage.getItem('pacmanNeon') !== 'false';
            if (tiltToggle) tiltToggle.checked = localStorage.getItem('pacmanTilt') !== 'false';
            if (levelModeSelect) levelModeSelect.value = localStorage.getItem('pacmanLevelMode') || 'sequential';
            if (startLevelInput) startLevelInput.value = parseInt(localStorage.getItem('pacmanStartLevel') || 1);
            if (manualLevelContainer) {
                if (levelModeSelect.value === 'manual') manualLevelContainer.classList.remove('hidden');
                else manualLevelContainer.classList.add('hidden');
            }
            if (gameModifierSelect) {
                gameModifierSelect.value = localStorage.getItem('pacmanModifier') || 'NONE';
            }
            if (flashlightRangeSelect) {
                flashlightRangeSelect.value = localStorage.getItem('pacmanFlashlightRange') || 'normal';
            }

        } else {
            gsap.to(settingsModal.querySelector('.modal-content'), {
                scale: 0.9,
                opacity: 0,
                y: 10,
                duration: 0.2,
                onComplete: () => settingsModal.classList.add('hidden')
            });
        }
    }

    // Event Listeners
    if (settingsToggle) settingsToggle.addEventListener('click', () => toggleSettings());
    if (modalClose) modalClose.addEventListener('click', () => toggleSettings(true));
    if (settingsModal) {
        settingsModal.addEventListener('click', (e) => {
            if (e.target === settingsModal) toggleSettings(true);
        });
    }

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            const targetContent = document.getElementById(`tab-${target}`);
            if (targetContent) targetContent.classList.add('active');
        });
    });

    // Option Toggles
    if (soundToggle) {
        soundToggle.addEventListener('change', () => {
            soundManager.enabled = soundToggle.checked;
            localStorage.setItem('pacmanSound', soundToggle.checked);
        });
    }

    if (retroAudioToggle) {
        retroAudioToggle.addEventListener('change', () => {
            soundManager.useOriginalSounds = retroAudioToggle.checked;
            localStorage.setItem('pacmanRetroAudio', retroAudioToggle.checked);
        });
    }

    if (hapticToggle) {
        hapticToggle.addEventListener('change', () => {
            game.hapticsEnabled = hapticToggle.checked;
            localStorage.setItem('pacmanHaptics', hapticToggle.checked);
        });
    }

    if (sirenToggle) {
        sirenToggle.addEventListener('change', () => {
            localStorage.setItem('pacmanSiren', sirenToggle.checked);
            soundManager.sirenEnabled = sirenToggle.checked;
        });
    }

    if (mazeToggle) {
        mazeToggle.addEventListener('change', () => {
            localStorage.setItem('pacmanMazes', mazeToggle.checked);
            game.dynamicMazesEnabled = mazeToggle.checked;
        });
    }

    if (telegraphToggle) {
        telegraphToggle.addEventListener('change', () => {
            localStorage.setItem('pacmanTelegraph', telegraphToggle.checked);
            game.wallTelegraphEnabled = telegraphToggle.checked;
        });
    }

    if (aiToggle) {
        aiToggle.addEventListener('change', () => {
            localStorage.setItem('pacmanAI', aiToggle.checked);
            game.authenticAIEnabled = aiToggle.checked;
        });
    }

    if (intermissionToggle) {
        intermissionToggle.addEventListener('change', () => {
            localStorage.setItem('pacmanIntermissions', intermissionToggle.checked);
            game.intermissionsEnabled = intermissionToggle.checked;
        });
    }

    if (confettiToggle) {
        confettiToggle.addEventListener('change', () => {
            localStorage.setItem('pacmanConfetti', confettiToggle.checked);
            game.confettiEnabled = confettiToggle.checked;
        });
    }

    if (scoreAnimToggle) {
        scoreAnimToggle.addEventListener('change', () => {
            localStorage.setItem('pacmanScoreAnim', scoreAnimToggle.checked);
            game.animatedScoreEnabled = scoreAnimToggle.checked;
        });
    }

    // === GOD MODE ===
    const godModeToggle = document.getElementById('god-mode-toggle');
    const godModeOverlay = document.getElementById('god-mode-overlay');
    const cheaterPopup = document.getElementById('cheater-popup');
    const cheaterYes1 = document.getElementById('cheater-yes-1');
    const cheaterYes2 = document.getElementById('cheater-yes-2');

    // Initialize God Mode from localStorage
    const godModeEnabled = localStorage.getItem('pacmanGodMode') === 'true';
    if (godModeToggle) godModeToggle.checked = godModeEnabled;
    if (godModeEnabled) {
        game.godMode = true;
        game.lives = 999;
    }

    if (godModeToggle) {
        godModeToggle.addEventListener('change', () => {
            if (godModeToggle.checked) {
                // Show video overlay
                const godModeVideo = document.getElementById('god-mode-video');
                if (godModeOverlay && godModeVideo) {
                    godModeOverlay.classList.remove('hidden');
                    godModeVideo.currentTime = 0;
                    godModeVideo.play();

                    // When video ends, show cheater popup
                    godModeVideo.onended = () => {
                        godModeOverlay.classList.add('hidden');
                        if (cheaterPopup) cheaterPopup.classList.remove('hidden');
                    };

                    // Fallback if video fails to play
                    godModeVideo.onerror = () => {
                        godModeOverlay.classList.add('hidden');
                        if (cheaterPopup) cheaterPopup.classList.remove('hidden');
                    };
                } else {
                    // No video, show popup directly
                    if (cheaterPopup) cheaterPopup.classList.remove('hidden');
                }
            } else {
                // Disable God Mode
                localStorage.setItem('pacmanGodMode', 'false');
                game.godMode = false;
                game.lives = 3;
            }
        });
    }

    // Cheater popup buttons - both say "Yes" and enable God Mode
    const activateGodMode = () => {
        if (cheaterPopup) cheaterPopup.classList.add('hidden');
        localStorage.setItem('pacmanGodMode', 'true');
        game.godMode = true;
        game.lives = 999;
        game.updateUI();

        // Show toast notification
        if (statsTracker && statsTracker.showAchievementToast) {
            statsTracker.showAchievementToast({
                icon: '𓅃',
                name: 'GOD MODE ACTIVATED',
                description: '999 lives. No shame. Pure vibes.'
            });
        }
    };

    if (cheaterYes1) cheaterYes1.addEventListener('click', activateGodMode);
    if (cheaterYes2) cheaterYes2.addEventListener('click', activateGodMode);

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (confirm('Are you sure? This will wipe ALL your stats, high scores, and achievements!')) {
                statsTracker.resetProgress();
                location.reload();
            }
        });
    }

    // Initial draw
    // Initial draw
    game.draw();

    console.log("🎮 J's PAC-MAN Premium Arcade Edition initialized!");
});

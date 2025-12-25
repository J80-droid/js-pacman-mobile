"use strict";

/**
 * Main Game Controller
 * Coordinates all game systems and handles state management
 */

import { Board } from './Board.js';
import { Pacman } from './Pacman.js';
import { Ghost, createGhosts } from './Ghost.js';
import { Renderer } from './Renderer.js';
import { ParticleSystem } from './ParticleSystem.js';
import { soundManager } from './SoundManager.js';
import { statsTracker } from './StatsTracker.js';
import { gsap } from 'gsap';
import { TILE_SIZE, SCORES, TIMINGS, SPEEDS, COLORS } from './constants.js';
import { LEVELS, BONUS_FRUITS } from '../levels/levels.js';
import { IntermissionManager } from './IntermissionManager.js';

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        this.renderer = new Renderer(canvas);
        this.renderer.init();

        this.particles = new ParticleSystem();
        this.intermissionManager = new IntermissionManager();

        // Game state
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('pacmanHighScore') || '0', 10);
        this.lives = 3;
        this.level = 1;

        // Level tracking for stats
        this.levelStartTime = 0;
        this.deathsThisLevel = 0;

        // Entities
        this.board = null;
        this.pacman = null;
        this.ghosts = [];
        this.bossGhost = null;
        this.displayedScore = 0; // For GSAP animations

        // Global Modifier (overrides level specific)
        this.globalModifier = 'NONE';

        this.scorePopups = [];
        this.newHighScoreAchieved = false; // Track if new high score toast shown this game
        this.godMode = false; // 99 lives mode
        this.speedMultiplier = 1.0; // Game speed: 0.7 (slow), 1.0 (normal), 1.3 (fast)

        // Ghost Mode Cycling (Scatter vs Chase)
        this.ghostModeTimer = 0;
        this.ghostModeCycle = 0; // 0-7, even = Scatter, odd = Chase
        this.currentGlobalMode = 'SCATTER';
        this.modeTimings = [7000, 20000, 7000, 20000, 5000, 20000, 5000, Infinity];

        // Speed boost
        this.speedBoosted = false;
        this.speedBoostTimer = null;

        // Teleporter cooldown
        this.teleportCooldown = false;

        // Dynamic Maze Timer
        this.dynamicMazeTimer = 0;
        this.isKillScreen = false;
        this.intermissionTimer = 0;

        // Bonus fruit
        this.bonusFruit = null;
        this.bonusFruitPosition = null;
        this.bonusFruitTimer = null;

        // DOM elements (will be set from main.js)
        this.elements = {};

        // Haptics
        this.hapticsEnabled = localStorage.getItem('pacmanHaptics') !== 'false';

        // Achievement notification queue
        this.achievementQueue = [];

        // Immersion settings (set from main.js)
        this.dynamicMazesEnabled = false; // Default off (hard mode)
        this.wallTelegraphEnabled = false; // Flash before wall shift
        this.authenticAIEnabled = localStorage.getItem('pacmanAI') !== 'false';
        this.intermissionsEnabled = localStorage.getItem('pacmanIntermissions') !== 'false';
        this.confettiEnabled = localStorage.getItem('pacmanConfetti') !== 'false';
        this.animatedScoreEnabled = localStorage.getItem('pacmanScoreAnim') !== 'false';

        // Level Progression Modes
        this.levelMode = 'sequential'; // sequential, shuffle, manual
        this.startLevelPreference = 1;
        this.flashlightRadius = 3.5; // Radius in tiles

        // Initialize first level

        // Initialize first level
        this.initLevel(1, true);

        // Final state init
        this.setState('attract'); // Trigger UI/border logic
    }

    setElements(elements) {
        this.elements = elements;
        this.updateUI();
    }

    getCurrentLevelData() {
        if (this.isKillScreen) return { ...LEVELS[9], modifier: 'GLITCH', wallColor: '#FF00FF' };

        // Support 999 levels by looping maze data
        const mazeIdx = Math.max(0, (this.level - 1)) % LEVELS.length;
        const data = { ...LEVELS[mazeIdx] };

        // Update name for levels beyond 10
        if (this.level > LEVELS.length) {
            data.name = `LEVEL ${this.level}`;
            data.subtitle = `ELITE MODE [${mazeIdx + 1}]`;
        }

        // Apply Global Modifier if set
        if (this.globalModifier && this.globalModifier !== 'NONE') {
            data.modifier = this.globalModifier;
            data.subtitle += ` [${this.globalModifier}]`;
        }

        return data;
    }

    initLevel(levelNum, isNewGame = false) {
        if (this.frightenedTimer) {
            clearTimeout(this.frightenedTimer.timerId);
            this.frightenedTimer = null;
        }
        if (this.bonusFruitTimer) {
            clearTimeout(this.bonusFruitTimer);
            this.bonusFruitTimer = null;
        }
        if (this.speedBoostTimer) {
            clearTimeout(this.speedBoostTimer);
            this.speedBoostTimer = null;
        }

        this.level = levelNum;
        this.isKillScreen = this.level === 256;

        // Current level stats
        this.levelStartTime = Date.now();
        this.deathsThisLevel = 0;

        // Load level data
        const levelData = this.getCurrentLevelData();

        // Initialize board
        this.board = new Board(levelData.maze);
        this.width = this.board.pixelWidth;
        this.height = this.board.pixelHeight;
        this.renderer.resize(this.width, this.height);

        // Initialize board
        this.board = new Board(levelData.maze);

        // Resize canvas
        this.renderer.resize(this.board.pixelWidth, this.board.pixelHeight);
        this.canvas.style.borderColor = levelData.wallColor;

        // Initialize Pac-Man
        const pacmanStart = this.board.findPacmanStart();
        this.pacman = new Pacman(pacmanStart);

        // Initialize ghosts
        const ghostSpawns = this.board.findGhostSpawns();
        this.ghosts = createGhosts(ghostSpawns);

        // GHOST MANIA Modifier
        if (levelData.modifier === 'GHOST_MANIA') {
            // Spawn 4 extra ghosts (clones of specific types)
            const extraGhosts = createGhosts(ghostSpawns);
            this.ghosts = [...this.ghosts, ...extraGhosts];
            // Make them slightly slower to balance chaos
            this.ghosts.forEach(g => g.speed *= 0.85);
        }

        // Initialize boss ghost if level has one
        this.bossGhost = null;
        if (levelData.hasBossGhost) {
            const bossSpawn = ghostSpawns[0] || { x: this.board.pixelWidth / 2, y: this.board.pixelHeight / 2 };
            this.bossGhost = new Ghost('boss', bossSpawn, 4);
            this.bossGhost.color = COLORS.ghosts.boss;
            this.bossGhost.speed = SPEEDS.ghost.boss;
            soundManager.playBossAppears();
        }

        // Reset game-specific state
        this.ghostEatenPoints = 200;
        this.ghostsEatenThisPowerUp = 0;
        this.scorePopups = [];
        this.bonusFruit = null;
        this.bonusFruitPosition = null;
        this.speedBoosted = false;
        this.teleportCooldown = false;
        this.particles.clear();

        // TIME ATTACK Modifier
        this.timeAttackActive = levelData.modifier === 'TIME_ATTACK';
        this.timeLeft = 60; // 60 seconds
        this.timeAttackTimer = 0;

        if (isNewGame) { // This block is for a truly new game start
            this.lives = this.godMode ? 999 : 3;
            statsTracker.addGamePlayed();
        } else if (this.godMode) {
            // Ensure lives stay at 999 in God Mode between levels
            this.lives = 999;
        }

        this.updateUI();
        this.draw();
    }

    resetPositions() {
        const pacmanStart = this.board.findPacmanStart();
        this.pacman.setStartPosition(pacmanStart);
        this.pacman.reset();

        const ghostSpawns = this.board.findGhostSpawns();
        this.ghosts.forEach((ghost, index) => {
            ghost.setStartPosition(ghostSpawns[index] || ghostSpawns[0]);
            ghost.reset();
        });

        if (this.bossGhost) {
            this.bossGhost.setStartPosition(ghostSpawns[0]);
            this.bossGhost.reset();
            this.bossGhost.speed = SPEEDS.ghost.boss;
        }

        this.speedBoosted = false;
        this.teleportCooldown = false;
    }

    // --- State Management ---

    setState(newState) {
        const oldState = this.state;
        this.state = newState;

        const needsLoop = ['playing', 'dying', 'levelComplete', 'intermission', 'start', 'paused', 'gameOver'].includes(this.state);

        if (needsLoop) {
            if (!this.gameLoopId) {
                this.gameLoopId = requestAnimationFrame(() => this.gameLoop());
            }
        } else {
            if (this.gameLoopId) {
                cancelAnimationFrame(this.gameLoopId);
                this.gameLoopId = null;
            }
        }

        if (this.state === 'playing') {
            document.body.classList.add('playing');
            soundManager.startSiren();
        } else {
            document.body.classList.remove('playing');
            soundManager.stopSiren();
        }

        this.updateUI();
    }

    // --- Score Management ---

    addScore(points) {
        this.score += points;
        const wasHighScore = this.score > this.highScore;
        const isNewHighScore = wasHighScore && !this.newHighScoreAchieved;

        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('pacmanHighScore', this.highScore.toString());

            // HIGH SCORE FANFARE - only trigger once per game
            if (isNewHighScore) {
                this.newHighScoreAchieved = true;

                // Celebratory confetti burst
                if (this.confettiEnabled) {
                    this.particles.emitLevelCompleteConfetti(this.width, this.height);
                }

                // Screen flash (gold)
                this.renderer.flash('#ffd700', 200);

                // Special fanfare sound
                soundManager.playLevelComplete();

                // Show toast notification
                statsTracker.showAchievementToast({
                    icon: '𓅃',
                    name: 'NEW HIGH SCORE!',
                    description: `${this.highScore} points!`
                });
            }
        }

        // Animate displayed score using GSAP
        if (this.animatedScoreEnabled) {
            gsap.to(this, {
                displayedScore: this.score,
                duration: 0.5,
                snap: { displayedScore: 1 },
                onUpdate: () => this.updateUI()
            });
        } else {
            this.displayedScore = this.score;
            this.updateUI();
        }

        statsTracker.checkScoreAchievement(this.score);
    }

    addScorePopup(value, position) {
        const popup = {
            id: Date.now() + Math.random(),
            value,
            position: { ...position }
        };
        this.scorePopups.push(popup);
        setTimeout(() => {
            this.scorePopups = this.scorePopups.filter(p => p.id !== popup.id);
        }, 800);
    }

    // --- Game Loop ---

    gameLoop() {
        if (this.state === 'playing') {
            this.update();
        }

        this.draw();

        if (this.gameLoopId) {
            this.gameLoopId = requestAnimationFrame(() => this.gameLoop());
        }
    }

    update() {
        const levelData = this.getCurrentLevelData();

        // TIME ATTACK Handling
        if (this.timeAttackActive && this.state === 'playing') {
            this.timeAttackTimer += 16.67;
            if (this.timeAttackTimer >= 1000) {
                this.timeAttackTimer = 0;
                this.timeLeft--;
                if (this.timeLeft <= 0) {
                    this.handleDeath();
                }
                this.updateUI(); // Refresh timer
            }
        }

        // Update particles
        this.particles.update();

        // Update Ghost Modes
        this.updateGhostModes();

        // Update Dynamic Maze
        if (this.dynamicMazesEnabled && this.state === 'playing') {
            this.dynamicMazeTimer += 16.67;
            if (this.dynamicMazeTimer >= 5000) { // Every 5 seconds
                this.dynamicMazeTimer = 0;
                this.board.toggleDynamicWalls();
            }
        }

        // Update Pac-Man speed based on boost and global speed multiplier
        const baseSpeed = this.speedBoosted ? SPEEDS.pacmanBoosted : SPEEDS.pacman;
        this.pacman.speed = baseSpeed * this.speedMultiplier;

        // Update Pac-Man
        this.pacman.update(this.board);

        // Check for dot/pellet eating
        const gridPos = this.pacman.getGridPosition();
        if (this.pacman.isOnGridCenter()) {
            const eaten = this.board.eatDot(gridPos.x, gridPos.y);

            if (eaten === 0) {  // Regular dot
                this.addScore(SCORES.dot);
                statsTracker.addDotEaten();
                soundManager.playEat();
                this.particles.emitDotEaten(
                    this.pacman.position.x + TILE_SIZE / 2,
                    this.pacman.position.y + TILE_SIZE / 2
                );

                // Check for bonus fruit spawn
                if (this.board.eatenDots === TIMINGS.bonusFruitAppearAfterDots && !this.bonusFruit) {
                    this.spawnBonusFruit();
                }

                // Update dynamic siren pitch/tempo
                soundManager.updateSiren(this.board.eatenDots / this.board.totalDots);
            } else if (eaten === 3) {  // Power pellet
                this.addScore(SCORES.powerPellet);
                soundManager.playPowerPellet();
                this.renderer.shake(8, 400);
                this.particles.emitPowerPellet(
                    this.pacman.position.x + TILE_SIZE / 2,
                    this.pacman.position.y + TILE_SIZE / 2
                );
                this.activateFrightenedMode(levelData.frightenedDuration);
                this.triggerHaptic();
            }

            // Check speed boost
            if (this.board.checkSpeedBoost(gridPos.x, gridPos.y)) {
                this.activateSpeedBoost();
            }

            // Check teleporter
            if (!this.teleportCooldown) {
                const dest = this.board.getTeleportDestination(gridPos.x, gridPos.y);
                if (dest) {
                    this.teleportPacman(dest);
                }
            }
        }

        // Check for bonus fruit eating
        if (this.bonusFruitPosition) {
            const dx = this.pacman.position.x - this.bonusFruitPosition.x;
            const dy = this.pacman.position.y - this.bonusFruitPosition.y;
            if (Math.sqrt(dx * dx + dy * dy) < TILE_SIZE) {
                this.addScore(this.bonusFruit.points);
                this.addScorePopup(this.bonusFruit.points, this.bonusFruitPosition);
                statsTracker.addFruitCollected();
                soundManager.playFruitCollected();
                this.particles.emitFruitCollected(
                    this.bonusFruitPosition.x + TILE_SIZE / 2,
                    this.bonusFruitPosition.y + TILE_SIZE / 2
                );
                this.bonusFruit = null;
                this.bonusFruitPosition = null;
            }
        }

        // Update ghosts
        const allGhosts = this.bossGhost ? [...this.ghosts, this.bossGhost] : this.ghosts;

        const blinky = this.ghosts.find(g => g.name === 'blinky');

        allGhosts.forEach(ghost => {
            // Cruise Elroy speed-up for Blinky
            let ghostSpeed = (levelData.ghostSpeed || SPEEDS.ghost.base) * this.speedMultiplier;
            if (ghost.name === 'blinky' && ghost.mode !== 'FRIGHTENED' && ghost.mode !== 'EATEN') {
                const dotsRemaining = this.board.totalDots - this.board.eatenDots;
                if (dotsRemaining <= 20) ghostSpeed = (levelData.ghostSpeed || SPEEDS.ghost.base) * 1.1 * this.speedMultiplier;
                if (dotsRemaining <= 10) ghostSpeed = (levelData.ghostSpeed || SPEEDS.ghost.base) * 1.2 * this.speedMultiplier;
            }
            ghost.speed = ghostSpeed;

            ghost.update(this.board, this.pacman, blinky, this.authenticAIEnabled);

            // Ghost trails for frightened mode
            if (ghost.mode === 'FRIGHTENED') {
                this.particles.emitGhostTrail(
                    ghost.position.x + TILE_SIZE / 2,
                    ghost.position.y + TILE_SIZE / 2,
                    COLORS.frightenedGhost
                );
            }

            // Collision check
            if (ghost.checkCollision(this.pacman)) {
                if (ghost.mode === 'FRIGHTENED') {
                    const isBoss = ghost === this.bossGhost;
                    const points = isBoss ? SCORES.bossGhost : this.ghostEatenPoints;

                    this.addScore(points);
                    this.addScorePopup(points, ghost.position);
                    this.ghostsEatenThisPowerUp++;

                    statsTracker.addGhostEaten();
                    statsTracker.trackGhostsEatenInPowerUp(this.ghostsEatenThisPowerUp);

                    if (isBoss) {
                        statsTracker.addBossGhostEaten();
                    }

                    soundManager.playGhostEaten();
                    this.particles.emitGhostEaten(
                        ghost.position.x + TILE_SIZE / 2,
                        ghost.position.y + TILE_SIZE / 2,
                        isBoss ? COLORS.ghosts.boss : ghost.color
                    );

                    if (!isBoss) {
                        this.ghostEatenPoints = Math.min(this.ghostEatenPoints * 2, SCORES.ghostMax);
                    }

                    ghost.setMode('EATEN');
                    setTimeout(() => {
                        const ghostSpawns = this.board.findGhostSpawns();
                        ghost.setStartPosition(ghostSpawns[ghost.index] || ghostSpawns[0]);
                        ghost.reset();
                        if (isBoss) {
                            ghost.speed = SPEEDS.ghost.boss;
                        }
                    }, TIMINGS.ghostRespawn);
                } else if (ghost.mode !== 'EATEN') {
                    this.handleDeath();
                }
            }
        });

        // Check level complete
        if (this.board.isComplete()) {
            this.handleLevelComplete();
        }
    }

    activateFrightenedMode(duration) {
        this.ghostEatenPoints = SCORES.ghostBase;
        this.ghostsEatenThisPowerUp = 0;

        const allGhosts = this.bossGhost ? [...this.ghosts, this.bossGhost] : this.ghosts;
        allGhosts.forEach(ghost => {
            if (ghost.mode !== 'EATEN') {
                ghost.setMode('FRIGHTENED');
            }
        });

        if (this.frightenedTimer) {
            clearTimeout(this.frightenedTimer.timerId);
        }

        const startTime = Date.now();
        const timerId = setTimeout(() => {
            const levelData = this.getCurrentLevelData();
            const allGhosts = this.bossGhost ? [...this.ghosts, this.bossGhost] : this.ghosts;
            allGhosts.forEach(ghost => {
                if (ghost.mode === 'FRIGHTENED') {
                    ghost.setMode('SCATTER', levelData.ghostSpeed);
                    if (ghost === this.bossGhost) {
                        ghost.speed = SPEEDS.ghost.boss;
                    }
                }
            });
            this.frightenedTimer = null;
        }, duration);

        this.frightenedTimer = { timerId, startTime };
    }

    updateGhostModes() {
        if (this.frightenedTimer || this.currentGlobalMode === 'EATEN') return;

        this.ghostModeTimer += 16.67; // Assuming 60fps roughly

        let currentPhaseDuration = this.modeTimings[this.ghostModeCycle];

        // Modern Mode: Shorter Scatter Times
        if (!this.authenticAIEnabled && this.ghostModeCycle % 2 === 0) {
            currentPhaseDuration = TIMINGS.modernScatterDuration;
        }

        if (this.ghostModeTimer > currentPhaseDuration) {
            this.ghostModeTimer = 0;
            this.ghostModeCycle++;

            if (this.ghostModeCycle >= this.modeTimings.length) {
                // Stay in Chase forever after last cycle
                this.currentGlobalMode = 'CHASE';
            } else {
                this.currentGlobalMode = (this.ghostModeCycle % 2 === 0) ? 'SCATTER' : 'CHASE';
            }

            // Update all ghosts to new mode
            const levelData = this.getCurrentLevelData();
            const allGhosts = this.bossGhost ? [...this.ghosts, this.bossGhost] : this.ghosts;

            allGhosts.forEach(ghost => {
                if (ghost.mode !== 'FRIGHTENED' && ghost.mode !== 'EATEN' && ghost.mode !== 'LEAVING') {
                    ghost.setMode(this.currentGlobalMode, levelData.ghostSpeed);
                    if (ghost === this.bossGhost) ghost.speed = SPEEDS.ghost.boss;
                }
            });
        }
    }

    activateSpeedBoost() {
        this.speedBoosted = true;
        statsTracker.addSpeedBoost();
        soundManager.playSpeedBoost();
        this.addScore(SCORES.speedBoost);

        this.particles.emitSpeedBoost(
            this.pacman.position.x + TILE_SIZE / 2,
            this.pacman.position.y + TILE_SIZE / 2
        );

        if (this.speedBoostTimer) {
            clearTimeout(this.speedBoostTimer);
        }

        this.speedBoostTimer = setTimeout(() => {
            this.speedBoosted = false;
            this.speedBoostTimer = null;
        }, TIMINGS.speedBoostDuration);
    }

    teleportPacman(destination) {
        // Emit particles at entry
        this.particles.emitTeleport(
            this.pacman.position.x + TILE_SIZE / 2,
            this.pacman.position.y + TILE_SIZE / 2,
            true
        );

        // Move pacman
        this.pacman.position.x = destination.x;
        this.pacman.position.y = destination.y;

        // Emit particles at exit
        this.particles.emitTeleport(
            destination.x + TILE_SIZE / 2,
            destination.y + TILE_SIZE / 2,
            false
        );

        soundManager.playTeleport();
        statsTracker.addTeleporterUse();

        // Cooldown to prevent instant re-teleport
        this.teleportCooldown = true;
        setTimeout(() => {
            this.teleportCooldown = false;
        }, 500);
    }

    spawnBonusFruit() {
        const fruitIndex = Math.min(this.level - 1, BONUS_FRUITS.length - 1);
        this.bonusFruit = BONUS_FRUITS[fruitIndex];

        // Find a safe spawn position (not in walls or ghost house)
        this.bonusFruitPosition = this.board.findFruitSpawnPosition();

        // Remove after duration
        this.bonusFruitTimer = setTimeout(() => {
            this.bonusFruit = null;
            this.bonusFruitPosition = null;
        }, TIMINGS.bonusFruitDuration);
    }

    handleDeath() {
        if (this.state !== 'playing') return;

        this.setState('dying');
        if (!this.godMode) {
            this.lives--;
        } else {
            this.lives = 999; // Explicitly keep it at 999
        }
        this.deathsThisLevel++;
        statsTracker.addDeath();

        soundManager.playDeath();
        this.renderer.shake(10, 500);
        this.particles.emitDeath(
            this.pacman.position.x + TILE_SIZE / 2,
            this.pacman.position.y + TILE_SIZE / 2
        );

        // Screen flash effect
        this.renderer.flash('#ffffff', 150);

        // GSAP Death Animation - "Deflate" effect
        this.pacman.deathScale = 1;
        this.pacman.deathRotation = 0;
        gsap.to(this.pacman, {
            deathScale: 0,
            deathRotation: Math.PI * 2,
            duration: 1.2,
            ease: "power2.in",
            onComplete: () => {
                this.pacman.deathScale = 1;
                this.pacman.deathRotation = 0;
            }
        });

        this.updateUI();

        setTimeout(() => {
            if (this.lives <= 0) {
                this.setState('gameOver');
            } else {
                this.resetPositions();
                this.setState('playing');
            }
        }, TIMINGS.deathDelay);
    }

    handleLevelComplete() {
        this.setState('levelComplete');
        soundManager.stopSiren();
        soundManager.playLevelComplete();

        // Celebratory Confetti!
        if (this.confettiEnabled) {
            this.particles.emitLevelCompleteConfetti(this.width, this.height);
        }

        // Calculate level stats
        const timeSeconds = Math.floor((Date.now() - this.levelStartTime) / 1000);
        const stars = statsTracker.addLevelCompleted(this.level, timeSeconds, this.deathsThisLevel);
        this.lastLevelStars = stars; // Track for UI
        statsTracker.addPlayTime(timeSeconds);

        setTimeout(async () => {
            // Trigger intermission after EVERY level for "wow" factor
            if (this.intermissionsEnabled) {
                this.setState('intermission'); // Hides UI
                await this.intermissionManager.play(this.level);
            }
            this.nextLevel();
        }, 1500); // 1.5s delay before intermission starts
    }

    startLevel() {
        this.showLevelIntro();
    }

    nextLevel() {
        // Shuffle Mode
        if (this.levelMode === 'shuffle') {
            this.level = Math.floor(Math.random() * LEVELS.length) + 1;
            this.initLevel(this.level);
            this.showLevelIntro();
            return;
        }

        // Sequential / Manual Mode (Proceeds linearly after start)
        this.level++;
        if (this.level > 999) {
            this.level = 1; // Final loop back after 999
        }

        this.initLevel(this.level);
        this.showLevelIntro();
    }

    showLevelIntro() {
        const levelData = this.getCurrentLevelData();

        soundManager.playGameStart();

        if (this.elements.levelInfo) {
            this.elements.levelInfo.classList.remove('hidden');
            this.elements.levelName.textContent = levelData.name;
            this.elements.levelSubtitle.textContent = levelData.hasBossGhost ? '⚠️ ' + levelData.subtitle + ' ⚠️' : levelData.subtitle;

            setTimeout(() => {
                this.elements.levelInfo.classList.add('hidden');
                this.setState('playing');
            }, 2500);
        } else {
            this.setState('playing');
        }
    }

    triggerHaptic() {
        if (this.hapticsEnabled && navigator.vibrate) {
            navigator.vibrate(50);
        }
    }

    // --- Drawing ---

    draw() {
        const levelData = this.getCurrentLevelData();
        this.renderer.clear();

        // MIRROR MODE
        if (levelData.modifier === 'MIRROR') {
            this.ctx.save();
            this.ctx.translate(this.width, 0);
            this.ctx.scale(-1, 1);
        }

        // INVISIBLE WALLS
        const invisibleWalls = levelData.modifier === 'INVISIBLE_WALLS';
        this.renderer.drawBoard(this.board, levelData.wallColor, invisibleWalls);

        // DARK MODE (Flashlight)
        if (levelData.modifier === 'DARK') {
            // We draw normal, then overlay darkness
        } else {
            // Normal generic things or simple post-checks
        }

        // Draw Kill Screen Glitch
        if (this.isKillScreen) {
            this.renderer.drawKillScreen(this.board);
        }
        this.renderer.drawPacman(this.pacman, this.speedBoosted);

        this.ghosts.forEach(ghost => {
            this.renderer.drawGhost(ghost, this.frightenedTimer, levelData.frightenedDuration, false);
        });

        if (this.bossGhost) {
            this.renderer.drawGhost(this.bossGhost, this.frightenedTimer, levelData.frightenedDuration, true);
        }

        if (this.bonusFruit && this.bonusFruitPosition) {
            this.renderer.drawBonusFruit(this.bonusFruit, this.bonusFruitPosition);
        }

        this.renderer.drawScorePopups(this.scorePopups);
        this.renderer.drawParticles(this.particles);

        // DARK MODE OVERLAY
        if (levelData.modifier === 'DARK' || this.globalModifier === 'DARK') {
            this.renderer.drawDarkModeOverlay(this.pacman, this.flashlightRadius);
        }

        // Restore Mirror
        if (levelData.modifier === 'MIRROR') {
            this.ctx.restore();
        }
    }

    // --- UI Updates ---

    updateUI() {
        const { score, highScore, level, lives, overlay, overlayTitle, overlayMessage, gameButton, attractScreen, gameContainer, lives: livesDisplay } = this.elements;
        const isAttract = this.state === 'attract';

        // Update score and level (only if elements exist)
        if (score) score.textContent = Math.floor(this.displayedScore);
        if (highScore) highScore.textContent = this.highScore;
        if (level) level.textContent = this.level;

        // Update lives display (dots or counter)
        if (livesDisplay) {
            livesDisplay.innerHTML = '';
            if (this.lives > 3) {
                // Show as number for high counts (God Mode)
                const count = document.createElement('span');
                count.style.fontSize = '0.8rem';
                count.textContent = `x${this.lives}`;
                livesDisplay.appendChild(count);
            } else {
                // Traditional dot display
                for (let i = 0; i < 3; i++) {
                    const life = document.createElement('span');
                    life.className = 'life-icon' + (i >= this.lives ? ' lost' : '');
                    life.textContent = '●';
                    livesDisplay.appendChild(life);
                }
            }
        }

        // TIME ATTACK UI Override
        if (this.timeAttackActive) {
            // Hijack High Score or Level for timer?
            // Or better: Hijack "SCORE" label to say "TIME"
            // Or append to lives display?
            if (highScore) {
                highScore.textContent = `${this.timeLeft}s`;
                highScore.style.color = this.timeLeft < 10 ? 'red' : 'inherit';
                // Update label
                const label = document.querySelector('.label-high');
                if (label) label.textContent = 'TIME';
            }
        } else {
            // Restore label if needed (might need reset logic if switching levels)
            const label = document.querySelector('.label-high');
            if (label && label.textContent === 'TIME') label.textContent = 'HIGH';
        }

        // Update screens and overlays
        if (attractScreen) attractScreen.classList.toggle('hidden', !isAttract);
        if (gameContainer) gameContainer.classList.toggle('attract-mode', isAttract);

        // Handle canvas visibility and border
        if (this.canvas) {
            this.canvas.style.visibility = isAttract ? 'hidden' : 'visible';
            if (!isAttract) {
                this.canvas.style.display = 'block';
                this.canvas.style.border = `3px solid ${this.getCurrentLevelData().wallColor}`;
            }
        }

        // Handle main overlay
        if (overlay) {
            const overlayStates = ['start', 'paused', 'gameOver', 'levelComplete', 'dying'];
            const shouldShowOverlay = overlayStates.includes(this.state);
            overlay.classList.toggle('hidden', !shouldShowOverlay);

            if (shouldShowOverlay && overlayTitle && overlayMessage && gameButton) {
                overlayTitle.className = 'overlay-title';

                switch (this.state) {
                    case 'start':
                        overlayTitle.textContent = 'READY?';
                        overlayTitle.classList.remove('danger', 'success');
                        overlayMessage.textContent = 'Swipe or use arrow keys to move';
                        gameButton.textContent = 'Start Game';
                        gameButton.style.display = 'inline-block';
                        break;
                    case 'paused':
                        overlayTitle.textContent = 'PAUSED';
                        overlayTitle.classList.remove('danger', 'success');
                        overlayMessage.textContent = 'Game is paused';
                        gameButton.textContent = 'Resume';
                        gameButton.style.display = 'inline-block';
                        break;
                    case 'dying':
                        overlayTitle.textContent = 'OOPS!';
                        overlayTitle.classList.add('danger');
                        overlayTitle.classList.remove('success');
                        overlayMessage.textContent = this.lives > 0 ? 'Get ready...' : `High Level: ${statsTracker.getStats().highestLevel}`;
                        gameButton.style.display = 'none';
                        break;
                    case 'levelComplete':
                        overlayTitle.textContent = `LEVEL ${this.level} COMPLETE!`;
                        overlayTitle.classList.add('success');
                        overlayTitle.classList.remove('danger');
                        const starsStr = '⭐'.repeat(this.lastLevelStars || 0);
                        const nextHasBoss = this.level < LEVELS.length && LEVELS[this.level].hasBossGhost;
                        overlayMessage.innerHTML = `<div class="stars">${starsStr}</div>` + (nextHasBoss ? '⚠️ Boss incoming...' : 'Get ready for the next level...');
                        gameButton.style.display = 'none';
                        break;
                    case 'gameOver':
                        overlayTitle.textContent = 'GAME OVER';
                        overlayTitle.classList.add('danger');
                        overlayTitle.classList.remove('success');
                        overlayMessage.textContent = `Final Score: ${this.score}`;
                        gameButton.textContent = 'Play Again';
                        gameButton.style.display = 'inline-block';
                        break;
                }
            }
        }
    }

    handleInput(direction) {
        if (this.state === 'playing' || this.state === 'start') {
            const levelData = this.getCurrentLevelData();
            // MIRROR MODE: Invert controls
            if (levelData.modifier === 'MIRROR') {
                if (direction === 'LEFT') direction = 'RIGHT';
                else if (direction === 'RIGHT') direction = 'LEFT';
            }

            this.pacman.requestDirection(direction);
        }
    }

    handleButtonClick() {
        // Initialize audio on first interaction
        soundManager.init();

        if (this.state === 'attract') {
            soundManager.playCoin();
            setTimeout(() => {
                // Determine start level
                if (this.levelMode === 'manual') {
                    this.level = this.startLevelPreference;
                } else if (this.levelMode === 'shuffle') {
                    this.level = Math.floor(Math.random() * LEVELS.length) + 1;
                } else {
                    this.level = 1;
                }

                this.initLevel(this.level, true); // true = new game
                this.setState('start');
            }, 500);
            return;
        }

        if (this.state === 'start') {
            this.startLevel();
        } else if (this.state === 'gameOver') {
            this.resetGame();
        } else if (this.state === 'levelComplete') {
            this.nextLevel();
        } else if (this.state === 'paused') {
            this.setState('playing');
        }
    }

    // Double tap to pause (for mobile)
    handleDoubleTap() {
        if (this.state === 'playing') {
            this.setState('paused');
        } else if (this.state === 'paused') {
            this.setState('playing');
        }
    }

    // Reset all game data (called from Game Over)
    resetGame() {
        this.lives = this.godMode ? 999 : 3; // God Mode lives logic
        this.score = 0;

        // Determine start level
        if (this.levelMode === 'manual') {
            this.level = this.startLevelPreference;
        } else if (this.levelMode === 'shuffle') {
            this.level = Math.floor(Math.random() * LEVELS.length) + 1;
        } else {
            this.level = 1;
        }

        this.initLevel(this.level, true);
        this.setState('start');
    }

    updateGhostModes() {
        if (this.state !== 'playing' || this.frightenedTimer) return;

        this.ghostModeTimer += 16.67; // Approx ms per frame
        const currentLimit = this.modeTimings[this.ghostModeCycle] || Infinity;

        if (this.ghostModeTimer >= currentLimit) {
            this.ghostModeTimer = 0;
            this.ghostModeCycle = (this.ghostModeCycle + 1) % this.modeTimings.length;
            this.currentGlobalMode = this.ghostModeCycle % 2 === 0 ? 'SCATTER' : 'CHASE';

            // Apply to all ghosts not frightened or eaten
            const allGhosts = this.bossGhost ? [...this.ghosts, this.bossGhost] : this.ghosts;
            allGhosts.forEach(ghost => {
                if (ghost.mode !== 'FRIGHTENED' && ghost.mode !== 'EATEN') {
                    ghost.setMode(this.currentGlobalMode);
                }
            });
        }
    }
}

export default Game;

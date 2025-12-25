"use strict";

/**
 * Statistics and Achievements Tracker
 */

const ACHIEVEMENTS = {
    GHOST_HUNTER: {
        id: 'ghost_hunter',
        name: 'Ghost Hunter',
        description: 'Eat all 4 ghosts in one power-up',
        icon: '👻'
    },
    PERFECT_LEVEL: {
        id: 'perfect_level',
        name: 'Perfect Level',
        description: 'Complete a level without dying',
        icon: '⭐'
    },
    SPEED_DEMON: {
        id: 'speed_demon',
        name: 'Speed Demon',
        description: 'Complete a level in under 60 seconds',
        icon: '⚡'
    },
    FRUIT_LOVER: {
        id: 'fruit_lover',
        name: 'Fruit Lover',
        description: 'Collect 10 bonus fruits',
        icon: '🍒'
    },
    HIGH_SCORER: {
        id: 'high_scorer',
        name: 'High Scorer',
        description: 'Score over 50,000 points',
        icon: '🏆'
    },
    BOSS_SLAYER: {
        id: 'boss_slayer',
        name: 'Boss Slayer',
        description: 'Eat the Boss Ghost',
        icon: '💀'
    },
    LEVEL_5: {
        id: 'level_5',
        name: 'Halfway There',
        description: 'Reach Level 5',
        icon: '🎮'
    },
    LEVEL_10: {
        id: 'level_10',
        name: 'Ultimate Champion',
        description: 'Complete all 10 levels',
        icon: '𓅃'
    },
    TELEPORTER: {
        id: 'teleporter',
        name: 'Teleporter',
        description: 'Use a teleporter 10 times',
        icon: '🌀'
    },
    BOOSTED: {
        id: 'boosted',
        name: 'Boosted',
        description: 'Collect 20 speed boosts',
        icon: '🚀'
    }
};

export class StatsTracker {
    constructor() {
        this.loadStats();
    }

    loadStats() {
        const saved = localStorage.getItem('pacmanStats');
        if (saved) {
            this.stats = JSON.parse(saved);
        } else {
            this.stats = this.getDefaultStats();
        }

        const savedAchievements = localStorage.getItem('pacmanAchievements');
        this.achievements = savedAchievements ? JSON.parse(savedAchievements) : {};

        const savedLeaderboard = localStorage.getItem('pacmanLeaderboard');
        this.leaderboard = savedLeaderboard ? JSON.parse(savedLeaderboard) : [];
    }

    getDefaultStats() {
        return {
            totalDotsEaten: 0,
            totalGhostsEaten: 0,
            totalFruitsCollected: 0,
            totalTimePlayed: 0,  // in seconds
            totalDeaths: 0,
            totalLevelsCompleted: 0,
            totalGamesPlayed: 0,
            highestLevel: 1,
            teleporterUses: 0,
            speedBoostsCollected: 0,
            ghostsEatenInSinglePowerUp: 0,
            bossGhostsEaten: 0,
            levelStars: {} // Store best stars per level: { '1': 3, '2': 2 }
        };
    }

    save() {
        localStorage.setItem('pacmanStats', JSON.stringify(this.stats));
        localStorage.setItem('pacmanAchievements', JSON.stringify(this.achievements));
        localStorage.setItem('pacmanLeaderboard', JSON.stringify(this.leaderboard));
    }

    // Stat tracking methods
    addDotEaten() {
        this.stats.totalDotsEaten++;
    }

    addGhostEaten() {
        this.stats.totalGhostsEaten++;
    }

    addFruitCollected() {
        this.stats.totalFruitsCollected++;
        this.checkAchievement('fruit_lover', this.stats.totalFruitsCollected >= 10);
    }

    addDeath() {
        this.stats.totalDeaths++;
    }

    addLevelCompleted(levelNum, timeSeconds, deathsThisLevel) {
        this.stats.totalLevelsCompleted++;
        if (levelNum > this.stats.highestLevel) {
            this.stats.highestLevel = levelNum;
        }

        // Store best star rating
        const stars = this.calculateStars(levelNum, timeSeconds, deathsThisLevel);
        const currentBest = this.stats.levelStars[levelNum] || 0;
        if (stars > currentBest) {
            this.stats.levelStars[levelNum] = stars;
        }

        // Check achievements
        this.checkAchievement('perfect_level', deathsThisLevel === 0);
        this.checkAchievement('speed_demon', timeSeconds < 60);
        this.checkAchievement('level_5', levelNum >= 5);
        this.checkAchievement('level_10', levelNum >= 10);

        this.save();
        return stars;
    }

    addTeleporterUse() {
        this.stats.teleporterUses++;
        this.checkAchievement('teleporter', this.stats.teleporterUses >= 10);
    }

    addSpeedBoost() {
        this.stats.speedBoostsCollected++;
        this.checkAchievement('boosted', this.stats.speedBoostsCollected >= 20);
    }

    trackGhostsEatenInPowerUp(count) {
        if (count > this.stats.ghostsEatenInSinglePowerUp) {
            this.stats.ghostsEatenInSinglePowerUp = count;
        }
        this.checkAchievement('ghost_hunter', count >= 4);
    }

    addBossGhostEaten() {
        this.stats.bossGhostsEaten++;
        this.checkAchievement('boss_slayer', true);
    }

    addGamePlayed() {
        this.stats.totalGamesPlayed++;
        this.save();
    }

    addPlayTime(seconds) {
        this.stats.totalTimePlayed += seconds;
    }

    checkScoreAchievement(score) {
        this.checkAchievement('high_scorer', score >= 50000);
    }

    // Achievement system
    checkAchievement(achievementId, condition) {
        if (condition && !this.achievements[achievementId]) {
            this.achievements[achievementId] = {
                unlockedAt: Date.now()
            };
            this.save();

            // Show toast notification for newly unlocked achievement
            const achievement = ACHIEVEMENTS[achievementId.toUpperCase()];
            if (achievement) {
                this.showAchievementToast(achievement);
            }

            return true; // Return true if newly unlocked
        }
        return false;
    }

    // Show achievement toast notification with GSAP animation
    showAchievementToast(achievement) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        // Create toast element
        const toast = document.createElement('div');
        toast.className = 'achievement-toast';
        toast.innerHTML = `
            <span class="toast-icon">${achievement.icon}</span>
            <div class="toast-content">
                <div class="toast-title">🏆 ${achievement.name}</div>
                <div class="toast-message">${achievement.description}</div>
            </div>
        `;

        container.appendChild(toast);

        // Animate in with GSAP (dynamic import to avoid circular deps)
        import('gsap').then(({ gsap }) => {
            // Slide in
            gsap.to(toast, {
                opacity: 1,
                x: 0,
                duration: 0.5,
                ease: 'back.out(1.7)'
            });

            // Auto-dismiss after 4 seconds
            gsap.to(toast, {
                opacity: 0,
                x: 100,
                duration: 0.3,
                delay: 4,
                ease: 'power2.in',
                onComplete: () => {
                    toast.remove();
                }
            });
        });
    }

    getAchievement(id) {
        return ACHIEVEMENTS[id.toUpperCase()];
    }

    getUnlockedAchievements() {
        return Object.keys(this.achievements).map(id => ({
            ...ACHIEVEMENTS[id.toUpperCase()],
            ...this.achievements[id]
        }));
    }

    // Leaderboard
    addToLeaderboard(initials, score, level) {
        this.leaderboard.push({
            initials: initials.toUpperCase().slice(0, 3),
            score,
            level,
            date: Date.now()
        });

        // Sort by score descending and keep top 10
        this.leaderboard.sort((a, b) => b.score - a.score);
        this.leaderboard = this.leaderboard.slice(0, 10);

        this.save();
    }

    getLeaderboard() {
        return this.leaderboard;
    }

    // Star rating for levels (based on time and deaths)
    calculateStars(levelNum, timeSeconds, deaths) {
        // Base time expectations per level (increases with level)
        const expectedTime = 45 + (levelNum * 10);

        if (deaths === 0 && timeSeconds < expectedTime * 0.7) {
            return 3; // Perfect - fast and no deaths
        } else if (deaths <= 1 && timeSeconds < expectedTime) {
            return 2; // Good - reasonable time, max 1 death
        } else {
            return 1; // Completed
        }
    }

    getStats() {
        return { ...this.stats };
    }

    formatPlayTime() {
        const total = this.stats.totalTimePlayed;
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const seconds = total % 60;

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds}s`;
        } else {
            return `${seconds}s`;
        }
    }

    resetProgress() {
        localStorage.removeItem('pacmanStats');
        localStorage.removeItem('pacmanAchievements');
        localStorage.removeItem('pacmanLeaderboard');
        localStorage.removeItem('pacmanHighScore');
        this.loadStats();
    }
}

export const statsTracker = new StatsTracker();
export { ACHIEVEMENTS };
export default StatsTracker;

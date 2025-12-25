"use strict";

/**
 * Game Constants and Configuration
 */

export const TILE_SIZE = 20;

export const SPEEDS = {
    pacman: 2,
    pacmanBoosted: 3.5,  // Speed when on boost tile
    ghost: {
        base: 1.5,
        frightened: 1,
        eaten: 3,
        boss: 2.5  // Boss ghost speed
    }
};

export const TIMINGS = {
    frightenedDefault: 8000,
    ghostRespawn: 3000,
    deathDelay: 2000,
    levelCompleteDelay: 2500,
    bonusFruitDuration: 10000,
    bonusFruitAppearAfterDots: 70,
    speedBoostDuration: 3000,
    speedBoostRespawn: 15000,
    bossAbilityCooldown: 5000, // Cooldown for boss phasing/dashing
    modernScatterDuration: 3000, // Shorter scatter in modern mode
    screenShakeDuration: 300
};

export const SCORES = {
    dot: 10,
    powerPellet: 50,
    ghostBase: 200,
    ghostMax: 1600,   // Added from audit (Original Pac-Man cap)
    speedBoost: 25,
    bossGhost: 1000
};

export const COLORS = {
    dot: '#fde047',
    powerPellet: '#fde047',
    pacman: '#facc15',
    ghosts: {
        blinky: '#ef4444',
        pinky: '#f472b6',
        inky: '#60a5fa',
        clyde: '#f97316',
        boss: '#9333ea'  // Purple boss ghost
    },
    frightenedGhost: '#2563eb',
    frightenedFlash: '#ffffff',
    speedBoost: '#22c55e',  // Green
    teleporter: '#a855f7'   // Purple
};

export const GHOST_NAMES = ['blinky', 'pinky', 'inky', 'clyde'];

// Tile types
export const TILES = {
    DOT: 0,
    WALL: 1,
    EMPTY: 2,
    POWER_PELLET: 3,
    GHOST_DOOR: 4,
    GHOST_SPAWN: 5,
    SPEED_BOOST: 6,
    TELEPORTER_A: 7,  // Paired teleporters
    TELEPORTER_B: 8
};

export const DIRECTIONS = {
    STOP: { x: 0, y: 0 },
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 }
};

export default {
    TILE_SIZE,
    SPEEDS,
    TIMINGS,
    SCORES,
    COLORS,
    GHOST_NAMES,
    TILES,
    DIRECTIONS
};

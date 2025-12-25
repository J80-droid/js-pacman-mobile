"use strict";

/**
 * Ghost Entity and AI - Complete Rebuild
 * 
 * State Machine:
 * - LEAVING: Move UP until out of ghost house (ignores walls)
 * - SCATTER: Move toward designated corner
 * - CHASE: Move toward Pac-Man (with personality per ghost)
 * - FRIGHTENED: Random movement
 * - EATEN: Move toward ghost house door, then LEAVING
 */

import { TILE_SIZE, SPEEDS, DIRECTIONS, COLORS, GHOST_NAMES } from './constants.js';

export class Ghost {
    constructor(name, startPosition, index = 0) {
        this.name = name;
        this.index = index;
        this.startPosition = { ...startPosition };
        this.position = { ...startPosition };
        this.direction = 'UP'; // Start moving UP immediately
        this.mode = 'LEAVING';
        this.speed = SPEEDS.ghost.base * 0.5;
        this.animationTimer = Math.random() * 100;
        this.color = COLORS.ghosts[name] || COLORS.ghosts.blinky;
        this.targetTile = { x: 0, y: 0 };
        this.bossAbilityTimer = 0;
        this.isPhasing = false;

        // Stagger release: each ghost waits a bit before leaving
        this.releaseDelay = index * 60; // ~1 second per ghost at 60fps
        this.releaseTimer = 0;
    }

    reset() {
        this.position = { ...this.startPosition };
        this.direction = 'UP';
        this.mode = 'LEAVING';
        this.speed = SPEEDS.ghost.base * 0.5;
        this.releaseTimer = 0;
    }

    setStartPosition(pos) {
        this.startPosition = { ...pos };
        this.position = { ...pos };
    }

    getGridPosition() {
        return {
            x: Math.round(this.position.x / TILE_SIZE),
            y: Math.round(this.position.y / TILE_SIZE)
        };
    }

    isOnGridCenter() {
        const gridX = Math.round(this.position.x / TILE_SIZE);
        const gridY = Math.round(this.position.y / TILE_SIZE);
        return (
            Math.abs(this.position.x - gridX * TILE_SIZE) < this.speed &&
            Math.abs(this.position.y - gridY * TILE_SIZE) < this.speed
        );
    }

    snapToGrid() {
        const gridPos = this.getGridPosition();
        this.position.x = gridPos.x * TILE_SIZE;
        this.position.y = gridPos.y * TILE_SIZE;
    }

    setMode(mode, baseGhostSpeed = SPEEDS.ghost.base) {
        this.mode = mode;
        switch (mode) {
            case 'FRIGHTENED':
                this.speed = SPEEDS.ghost.frightened;
                break;
            case 'EATEN':
                this.speed = SPEEDS.ghost.eaten;
                break;
            case 'LEAVING':
                this.speed = SPEEDS.ghost.base * 0.5;
                break;
            default:
                this.speed = baseGhostSpeed;
        }
    }

    getOppositeDirection() {
        const opposites = { 'UP': 'DOWN', 'DOWN': 'UP', 'LEFT': 'RIGHT', 'RIGHT': 'LEFT' };
        return opposites[this.direction] || 'STOP';
    }

    /**
     * Check if ghost has exited the ghost house
     */
    hasExitedHouse(board) {
        const gridPos = this.getGridPosition();
        const door = board.findGhostDoor();

        // If no door found, use a fallback check
        if (!door) {
            return gridPos.y < 9; // Reasonable default for most mazes
        }

        const doorRow = Math.floor(door.y / TILE_SIZE);
        return gridPos.y <= doorRow - 2;
    }

    /**
     * Check if ghost has reached the ghost house door (for EATEN state)
     */
    hasReachedDoor(board) {
        const door = board.findGhostDoor();
        if (!door) return false;

        return Math.abs(this.position.x - door.x) < 5 &&
            Math.abs(this.position.y - door.y) < 5;
    }

    /**
     * Calculate target tile based on current mode and personality
     */
    calculateTarget(pacman, board, blinky, isAuthentic) {
        const pacGrid = pacman.getGridPosition();

        if (this.mode === 'SCATTER' && isAuthentic) {
            const corners = {
                'blinky': { x: board.width - 2, y: -2 },
                'pinky': { x: 2, y: -2 },
                'inky': { x: board.width - 2, y: board.height + 2 },
                'clyde': { x: 0, y: board.height + 2 },
                'boss': { x: board.width / 2, y: board.height / 2 }
            };
            return corners[this.name] || corners.blinky;
        }

        // CHASE mode - each ghost has unique targeting
        const dir = DIRECTIONS[pacman.direction] || { x: 0, y: 0 };

        switch (this.name) {
            case 'blinky':
                return pacGrid;
            case 'pinky':
                return { x: pacGrid.x + dir.x * 4, y: pacGrid.y + dir.y * 4 };
            case 'inky':
                if (!blinky) return pacGrid;
                const blinkyGrid = blinky.getGridPosition();
                const pivotX = pacGrid.x + dir.x * 2;
                const pivotY = pacGrid.y + dir.y * 2;
                return {
                    x: pivotX + (pivotX - blinkyGrid.x),
                    y: pivotY + (pivotY - blinkyGrid.y)
                };
            case 'clyde': {
                const dx = pacGrid.x - this.getGridPosition().x;
                const dy = pacGrid.y - this.getGridPosition().y;
                return (dx * dx + dy * dy > 64) ? pacGrid : { x: 0, y: board.height + 2 };
            }
            case 'boss':
                return { x: pacGrid.x + dir.x * 5, y: pacGrid.y + dir.y * 5 };
            default:
                return pacGrid;
        }
    }

    /**
     * Find the best direction to move toward target
     */
    findBestDirection(board, isAuthentic) {
        const gridPos = this.getGridPosition();
        const opposite = this.getOppositeDirection();
        const possibleDirs = [];

        // Priority order: UP, LEFT, DOWN, RIGHT (original arcade)
        ['UP', 'LEFT', 'DOWN', 'RIGHT'].forEach(dirName => {
            if (dirName === opposite) return;

            const dir = DIRECTIONS[dirName];
            const nextX = gridPos.x + dir.x;
            const nextY = gridPos.y + dir.y;

            // Check if walkable
            const isWall = board.isWall(nextX, nextY, false);

            if (!isWall) {
                // Only block entering the ghost spawn area (not the door area above it)
                const tile = board.getTile(nextX, nextY);
                const isSpawnArea = tile === 5; // GHOST_SPAWN tile

                if (this.mode !== 'EATEN' && isSpawnArea) {
                    // Skip this direction - can't enter spawn
                } else {
                    possibleDirs.push(dirName);
                }
            }

            // Tunnel wrapping
            if ((nextX < 0 || nextX >= board.width) && board.isTunnel && board.isTunnel(nextY)) {
                possibleDirs.push(dirName);
            }
        });

        // No valid directions - reverse
        if (possibleDirs.length === 0) {
            return opposite;
        }

        // FRIGHTENED: random
        if (this.mode === 'FRIGHTENED') {
            return possibleDirs[Math.floor(Math.random() * possibleDirs.length)];
        }

        // Otherwise, pick direction closest to target
        let bestDir = possibleDirs[0];
        let minDist = Infinity;

        possibleDirs.forEach(dirName => {
            const dir = DIRECTIONS[dirName];
            const nextX = gridPos.x + dir.x;
            const nextY = gridPos.y + dir.y;
            const dx = this.targetTile.x - nextX;
            const dy = this.targetTile.y - nextY;
            const distSq = dx * dx + dy * dy;

            if (distSq < minDist) {
                minDist = distSq;
                bestDir = dirName;
            }
        });

        return bestDir;
    }

    /**
     * Main update loop
     */
    update(board, pacman, blinky = null, isAuthentic = true) {
        this.animationTimer++;

        // Handle staggered release
        if (this.mode === 'LEAVING' && this.releaseTimer < this.releaseDelay) {
            this.releaseTimer++;
            return; // Wait before moving
        }

        // State transitions
        if (this.mode === 'LEAVING' && this.hasExitedHouse(board)) {
            this.setMode('SCATTER');
            this.snapToGrid(); // Ensure we're on grid for pathfinding
            // Pick an initial direction (prefer LEFT or RIGHT to spread out)
            this.direction = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
        }

        if (this.mode === 'EATEN' && this.hasReachedDoor(board)) {
            this.setMode('LEAVING');
            this.releaseTimer = this.releaseDelay; // Skip stagger when respawning
        }

        // Boss phasing ability
        if (this.name === 'boss' && !isAuthentic && this.mode === 'CHASE') {
            this.bossAbilityTimer++;
            this.isPhasing = this.bossAbilityTimer > 300 && this.bossAbilityTimer < 420;
            this.isPhasing = false;
        }

        // Grid center check with adaptive tolerance logic
        const gridX = Math.round(this.position.x / TILE_SIZE);
        const gridY = Math.round(this.position.y / TILE_SIZE);

        // Tolerance determines valid turning points. 
        // Must be approx half of speed to catch the frame where we are closest to center.
        // If tolerance is too large (larger than speed), we snap back repeatedly.
        const tolerance = this.speed * 0.6;
        const onGridCenter = Math.abs(this.position.x - gridX * TILE_SIZE) <= tolerance &&
            Math.abs(this.position.y - gridY * TILE_SIZE) <= tolerance;

        // Direction selection
        if (this.mode === 'LEAVING') {
            // NOCLIP MODE: Move directly to door center
            const door = board.findGhostDoor();
            const doorX = door ? door.x : (9 * TILE_SIZE);
            const doorY = door ? door.y : (9 * TILE_SIZE);

            // 1. Align X with door
            if (Math.abs(this.position.x - doorX) > 2) {
                this.direction = this.position.x < doorX ? 'RIGHT' : 'LEFT';
            }
            // 2. Once aligned X, go UP through door
            else {
                this.position.x = doorX;
                this.direction = 'UP';

                // CHECK EXIT: If we are fully above the door row (row 9), switch to SCATTER
                if (this.position.y < (doorY - TILE_SIZE)) {
                    this.setMode('SCATTER');
                    this.snapToGrid();
                    this.direction = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
                }
            }
        } else if (onGridCenter) {
            // Snap to grid when at center
            this.position.x = gridX * TILE_SIZE;
            this.position.y = gridY * TILE_SIZE;

            // Calculate target and find best direction
            this.targetTile = this.calculateTarget(pacman, board, blinky, isAuthentic);

            // Get possible directions (not opposite, not wall)
            const opposite = this.getOppositeDirection();
            const possibleDirs = [];

            ['UP', 'LEFT', 'DOWN', 'RIGHT'].forEach(dirName => {
                if (dirName === opposite) return;
                const dir = DIRECTIONS[dirName];
                const nextX = gridX + dir.x;
                const nextY = gridY + dir.y;

                // Simple wall check - ignore ghost house restrictions for now
                if (!board.isWall(nextX, nextY, false)) {
                    possibleDirs.push(dirName);
                }
            });

            if (possibleDirs.length === 0) {
                // Dead end - reverse
                this.direction = opposite;
            } else if (this.mode === 'FRIGHTENED') {
                // Random for frightened
                this.direction = possibleDirs[Math.floor(Math.random() * possibleDirs.length)];
            } else {
                // Pick direction closest to target
                let bestDir = possibleDirs[0];
                let minDist = Infinity;
                possibleDirs.forEach(dirName => {
                    const dir = DIRECTIONS[dirName];
                    const nextX = gridX + dir.x;
                    const nextY = gridY + dir.y;
                    const dx = this.targetTile.x - nextX;
                    const dy = this.targetTile.y - nextY;
                    const distSq = dx * dx + dy * dy;
                    if (distSq < minDist) {
                        minDist = distSq;
                        bestDir = dirName;
                    }
                });
                this.direction = bestDir;
            }
        }

        // Always apply movement
        if (this.direction && this.direction !== 'STOP') {
            const dir = DIRECTIONS[this.direction];
            if (dir) {
                // In LEAVING mode, we IGNORE walls (noclip)
                if (this.mode === 'LEAVING') {
                    this.position.x += dir.x * this.speed;
                    this.position.y += dir.y * this.speed;
                } else {
                    // Normal movement with wall checks implies pre-checked directions
                    // But here we rely on the fact that we chose a valid direction at grid center
                    this.position.x += dir.x * this.speed;
                    this.position.y += dir.y * this.speed;
                }
            }
        }

        // Tunnel wrapping
        if (this.position.x >= board.pixelWidth) {
            this.position.x = -TILE_SIZE;
        } else if (this.position.x <= -TILE_SIZE) {
            this.position.x = board.pixelWidth;
        }
    }

    checkCollision(pacman) {
        const dx = pacman.position.x - this.position.x;
        const dy = pacman.position.y - this.position.y;
        return Math.sqrt(dx * dx + dy * dy) < TILE_SIZE - 4;
    }
}

export function createGhosts(spawnPositions) {
    return GHOST_NAMES.map((name, index) => {
        const pos = spawnPositions[index] || spawnPositions[0];
        return new Ghost(name, pos, index);
    });
}

export default Ghost;

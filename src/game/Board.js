"use strict";

import { TILE_SIZE, TILES, TIMINGS } from './constants.js';

export class Board {
    constructor(mazeLayout) {
        this.originalLayout = mazeLayout;
        this.grid = [];
        this.width = 0;
        this.height = 0;
        this.totalDots = 0;
        this.eatenDots = 0;
        this.teleporterA = [];  // List of teleporter A positions
        this.teleporterB = [];  // List of teleporter B positions
        this.speedBoosts = [];  // List of speed boost positions
        this.tunnelRows = new Set(); // Rows where screen wrapping can occur
        this.reset();
    }

    reset() {
        // Deep copy the maze
        this.grid = this.originalLayout.map(row => [...row]);
        this.height = this.grid.length;
        this.width = this.grid[0].length;

        // Reset special tile trackers
        this.teleporterA = [];
        this.teleporterB = [];
        this.speedBoosts = [];

        // Count total dots and find special tiles
        this.totalDots = 0;
        this.eatenDots = 0;
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const tile = this.grid[y][x];
                if (tile === TILES.DOT || tile === TILES.POWER_PELLET) {
                    this.totalDots++;
                } else if (tile === TILES.SPEED_BOOST) {
                    this.speedBoosts.push({ x, y, active: true });
                } else if (tile === TILES.TELEPORTER_A) {
                    this.teleporterA.push({ x, y });
                } else if (tile === TILES.TELEPORTER_B) {
                    this.teleporterB.push({ x, y });
                }
            }
        }

        // Find all tunnel rows (rows that are open on both ends)
        this.tunnelRows = new Set();
        for (let y = 0; y < this.height; y++) {
            if (this.grid[y][0] !== TILES.WALL && this.grid[y][this.width - 1] !== TILES.WALL) {
                this.tunnelRows.add(y);
            }
        }
    }

    isTunnel(y) {
        return this.tunnelRows.has(y);
    }

    getTile(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return TILES.EMPTY;  // Out of bounds treated as empty (for tunnels)
        }
        return this.grid[y][x];
    }

    setTile(x, y, value) {
        if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
            this.grid[y][x] = value;
        }
    }

    isWall(x, y, forPacman = true) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return true;
        }
        const tile = this.grid[y][x];
        if (forPacman) {
            // Pac-Man cannot pass through walls, ghost door, or ghost spawn
            return tile === TILES.WALL || tile === TILES.GHOST_DOOR || tile === TILES.GHOST_SPAWN;
        }
        // Ghosts can only not pass through walls
        return tile === TILES.WALL;
    }

    isGhostHouse(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return false;
        }
        const tile = this.grid[y][x];
        return tile === TILES.GHOST_DOOR || tile === TILES.GHOST_SPAWN;
    }

    findGhostDoor() {
        // Scan the maze for the GHOST_DOOR tile and return its pixel position
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (this.grid[y][x] === TILES.GHOST_DOOR) {
                    return { x: x * TILE_SIZE, y: y * TILE_SIZE };
                }
            }
        }
        // Fallback: center of the board if no door found
        return { x: Math.floor(this.width / 2) * TILE_SIZE, y: Math.floor(this.height / 2) * TILE_SIZE };
    }

    findPacmanStart() {
        // Find an empty dot tile near bottom center for Pac-Man start

        // Search for first dot tile near bottom center

        for (let y = this.height - 3; y >= 0; y--) {
            for (let x = Math.floor(this.width / 2) - 2; x < Math.floor(this.width / 2) + 2; x++) {
                if (this.grid[y] && this.grid[y][x] === TILES.DOT) {
                    return { x: x * TILE_SIZE, y: y * TILE_SIZE };
                }
            }
        }
        // Ultimate fallback: center bottom
        return { x: Math.floor(this.width / 2) * TILE_SIZE, y: (this.height - 4) * TILE_SIZE };
    }

    findGhostSpawns() {
        // Find all GHOST_SPAWN tiles
        const spawns = [];
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (this.grid[y][x] === TILES.GHOST_SPAWN) {
                    spawns.push({ x: x * TILE_SIZE, y: y * TILE_SIZE });
                }
            }
        }
        // If no spawns found, use positions around the door
        if (spawns.length === 0) {
            const door = this.findGhostDoor();
            for (let i = 0; i < 4; i++) {
                spawns.push({ x: door.x + (i - 1.5) * TILE_SIZE, y: door.y + TILE_SIZE });
            }
        }
        return spawns;
    }

    findFruitSpawnPosition() {
        // Find a good position for bonus fruit (typically center of maze)
        const centerX = Math.floor(this.width / 2);
        const centerY = Math.floor(this.height / 2);

        // Search outward from center for an empty or dot tile
        for (let radius = 0; radius < 5; radius++) {
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                    const x = centerX + dx;
                    const y = centerY + dy;
                    if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
                        const tile = this.grid[y][x];
                        if (tile === TILES.DOT || tile === TILES.EMPTY) {
                            return { x: x * TILE_SIZE, y: y * TILE_SIZE };
                        }
                    }
                }
            }
        }
        // Fallback
        return { x: centerX * TILE_SIZE, y: centerY * TILE_SIZE };
    }

    eatDot(x, y) {
        const tile = this.getTile(x, y);
        if (tile === TILES.DOT || tile === TILES.POWER_PELLET) {
            this.setTile(x, y, TILES.EMPTY);
            this.eatenDots++;
            return tile;
        }
        return null;
    }

    // Check if there's a speed boost at position and consume it
    checkSpeedBoost(x, y) {
        const boost = this.speedBoosts.find(b => b.x === x && b.y === y && b.active);
        if (boost) {
            boost.active = false;
            // Respawn after configured time
            setTimeout(() => {
                boost.active = true;
            }, TIMINGS.speedBoostRespawn);
            return true;
        }
        return false;
    }

    // Get teleport destination (A->B or B->A)
    getTeleportDestination(x, y) {
        const tile = this.getTile(x, y);

        if (tile === TILES.TELEPORTER_A && this.teleporterB.length > 0) {
            // Find a random B teleporter (or the first one)
            const dest = this.teleporterB[Math.floor(Math.random() * this.teleporterB.length)];
            return { x: dest.x * TILE_SIZE, y: dest.y * TILE_SIZE };
        }

        if (tile === TILES.TELEPORTER_B && this.teleporterA.length > 0) {
            // Find a random A teleporter (or the first one)
            const dest = this.teleporterA[Math.floor(Math.random() * this.teleporterA.length)];
            return { x: dest.x * TILE_SIZE, y: dest.y * TILE_SIZE };
        }

        return null;
    }

    isComplete() {
        return this.eatenDots >= this.totalDots && this.totalDots > 0;
    }

    get pixelWidth() {
        return this.width * TILE_SIZE;
    }

    get pixelHeight() {
        return this.height * TILE_SIZE;
    }

    // Get all active speed boost positions for rendering
    getActiveSpeedBoosts() {
        return this.speedBoosts.filter(b => b.active);
    }

    // Get all teleporter positions for rendering
    getTeleporters() {
        return {
            a: this.teleporterA,
            b: this.teleporterB
        };
    }

    // --- Dynamic Mazes ---

    // Toggle specific walls to create moving maze effect
    toggleDynamicWalls() {
        // Find eligible walls to toggle (only outer ring walls, not core structure)
        const candidates = [];

        // Scan for walls that can be toggled (not on borders, not ghost house)
        for (let y = 2; y < this.height - 2; y++) {
            for (let x = 2; x < this.width - 2; x++) {
                const tile = this.getTile(x, y);
                // Only toggle regular walls (type 1), not ghost door (5) or house (4)
                if (tile === TILES.WALL) {
                    // Check if wall has at least 2 adjacent open spaces (not trapping)
                    const openNeighbors = [
                        this.getTile(x - 1, y),
                        this.getTile(x + 1, y),
                        this.getTile(x, y - 1),
                        this.getTile(x, y + 1)
                    ].filter(t => t !== TILES.WALL && t !== TILES.GHOST_DOOR).length;

                    if (openNeighbors >= 2) {
                        candidates.push({ x, y, type: 'wall' });
                    }
                } else if (tile === TILES.EMPTY || tile === TILES.DOT) {
                    // Empty space that could become wall
                    const wallNeighbors = [
                        this.getTile(x - 1, y),
                        this.getTile(x + 1, y),
                        this.getTile(x, y - 1),
                        this.getTile(x, y + 1)
                    ].filter(t => t === TILES.WALL).length;

                    if (wallNeighbors >= 2) {
                        candidates.push({ x, y, type: 'open' });
                    }
                }
            }
        }

        if (candidates.length === 0) return;

        // Pick random candidates to toggle (max 3)
        const toToggle = [];
        const shuffled = candidates.sort(() => Math.random() - 0.5);

        for (let i = 0; i < Math.min(3, shuffled.length); i++) {
            toToggle.push(shuffled[i]);
        }

        // Store original state for potential revert
        const originalStates = toToggle.map(c => ({
            x: c.x,
            y: c.y,
            tile: this.getTile(c.x, c.y)
        }));

        // Apply toggle
        for (const cell of toToggle) {
            if (cell.type === 'wall') {
                this.setTile(cell.x, cell.y, TILES.EMPTY);
            } else {
                this.setTile(cell.x, cell.y, TILES.WALL);
            }
        }

        // Validate path still exists
        const pacStart = this.findPacmanStart();
        const ghostDoor = this.findGhostDoor();

        if (!this.hasPath(
            Math.floor(pacStart.x / TILE_SIZE),
            Math.floor(pacStart.y / TILE_SIZE),
            ghostDoor.x,
            ghostDoor.y
        )) {
            // Revert changes - path is blocked
            for (const orig of originalStates) {
                this.setTile(orig.x, orig.y, orig.tile);
            }
            console.log('Dynamic maze toggle reverted - would block path');
        }
    }

    // BFS path validation
    hasPath(startX, startY, endX, endY) {
        const visited = new Set();
        const queue = [{ x: startX, y: startY }];

        while (queue.length > 0) {
            const current = queue.shift();
            const key = `${current.x},${current.y}`;

            if (current.x === endX && current.y === endY) {
                return true;
            }

            if (visited.has(key)) continue;
            visited.add(key);

            // Check 4 neighbors
            const neighbors = [
                { x: current.x - 1, y: current.y },
                { x: current.x + 1, y: current.y },
                { x: current.x, y: current.y - 1 },
                { x: current.x, y: current.y + 1 }
            ];

            for (const neighbor of neighbors) {
                if (neighbor.x < 0 || neighbor.x >= this.width ||
                    neighbor.y < 0 || neighbor.y >= this.height) {
                    continue;
                }

                const tile = this.getTile(neighbor.x, neighbor.y);
                // Can traverse non-wall tiles (dots, empty, ghost door, etc)
                if (tile !== TILES.WALL) {
                    const nKey = `${neighbor.x},${neighbor.y}`;
                    if (!visited.has(nKey)) {
                        queue.push(neighbor);
                    }
                }
            }
        }

        return false;
    }
}

export default Board;

"use strict";

/**
 * Pac-Man Entity
 */

import { TILE_SIZE, SPEEDS, DIRECTIONS, COLORS } from './constants.js';

export class Pacman {
    constructor(startPosition) {
        this.startPosition = { ...startPosition };
        this.position = { ...startPosition };
        this.direction = 'STOP';
        this.requestedDirection = 'STOP';
        this.speed = SPEEDS.pacman;
        this.animationTimer = 0;
        this.color = COLORS.pacman;
    }

    reset() {
        this.position = { ...this.startPosition };
        this.direction = 'STOP';
        this.requestedDirection = 'STOP';
        this.animationTimer = 0;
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

    canMove(direction, gridX, gridY, board, isTunnelRow) {
        switch (direction) {
            case 'UP':
                return !board.isWall(gridX, gridY - 1);
            case 'DOWN':
                return !board.isWall(gridX, gridY + 1);
            case 'LEFT':
                return !board.isWall(gridX - 1, gridY) || (isTunnelRow && gridX === 0);
            case 'RIGHT':
                return !board.isWall(gridX + 1, gridY) || (isTunnelRow && gridX === board.width - 1);
            default:
                return true;
        }
    }

    update(board) {
        this.animationTimer++;

        const gridPos = this.getGridPosition();
        const isTunnelRow = board.isTunnel(gridPos.y);

        if (this.isOnGridCenter()) {
            this.snapToGrid();

            // Try to change to requested direction
            if (this.canMove(this.requestedDirection, gridPos.x, gridPos.y, board, isTunnelRow)) {
                this.direction = this.requestedDirection;
            }

            // Stop if can't continue in current direction
            if (!this.canMove(this.direction, gridPos.x, gridPos.y, board, isTunnelRow)) {
                this.direction = 'STOP';
            }
        }

        // Move
        if (this.direction !== 'STOP') {
            const dir = DIRECTIONS[this.direction];
            this.position.x += dir.x * this.speed;
            this.position.y += dir.y * this.speed;
        }

        // Tunnel wrapping
        if (this.position.x >= board.pixelWidth) {
            this.position.x = -TILE_SIZE;
        } else if (this.position.x <= -TILE_SIZE) {
            this.position.x = board.pixelWidth;
        }
    }

    requestDirection(direction) {
        this.requestedDirection = direction;
    }
}

export default Pacman;

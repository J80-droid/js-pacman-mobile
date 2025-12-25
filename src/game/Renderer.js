"use strict";

/**
 * Canvas Renderer - Handles all drawing operations
 */

import { TILE_SIZE, COLORS, TILES, TIMINGS } from './constants.js';

export class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.shakeOffset = { x: 0, y: 0 };
        this.shakeIntensity = 0;
        this.flashColor = null;
        this.flashOpacity = 0;
    }

    init() {
        // Reserved for future use
    }

    setCRT(enabled) {
        // CRT feature removed
    }

    resize(width, height) {
        this.canvas.width = width;
        this.canvas.height = height;
    }

    clear() {
        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);
        this.ctx.clearRect(-10, -10, this.canvas.width + 20, this.canvas.height + 20);
        this.ctx.restore();
    }

    renderFinal(glitchIntensity = 0) {
        // No-op since CRT removed, drawing is direct to canvas
    }

    // Screen flash effect
    flash(color = '#ffffff', duration = 150) {
        this.flashColor = color;
        this.flashOpacity = 1;

        // Fade out the flash
        const fadeStep = 0.1;
        const fadeInterval = setInterval(() => {
            this.flashOpacity -= fadeStep;
            if (this.flashOpacity <= 0) {
                this.flashOpacity = 0;
                this.flashColor = null;
                clearInterval(fadeInterval);
            }
        }, duration * fadeStep);
    }

    drawFlash() {
        if (this.flashColor && this.flashOpacity > 0) {
            this.ctx.save();
            this.ctx.globalAlpha = this.flashOpacity;
            this.ctx.fillStyle = this.flashColor;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.restore();
        }
    }

    // --- Kill Screen Glitch ---
    drawKillScreen(board) {
        const halfWidth = board.width / 2;
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*";
        const colors = ['#FF00FF', '#00FFFF', '#FFFF00', '#FFFFFF', '#FF0000', '#00FF00'];

        this.ctx.save();
        this.ctx.font = `${TILE_SIZE - 2}px monospace`;

        for (let y = 0; y < board.height; y++) {
            for (let x = Math.floor(halfWidth); x < board.width; x++) {
                const px = x * TILE_SIZE;
                const py = y * TILE_SIZE;

                // Random background block
                if (Math.random() > 0.5) {
                    this.ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
                    this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                }

                // Random character
                this.ctx.fillStyle = '#000';
                this.ctx.fillText(
                    chars[Math.floor(Math.random() * chars.length)],
                    px + 2,
                    py + TILE_SIZE - 2
                );
            }
        }
        this.ctx.restore();
    }

    // Screen shake effect
    shake(intensity = 5, duration = 300) {
        this.shakeIntensity = intensity;
        const startTime = Date.now();

        const updateShake = () => {
            const elapsed = Date.now() - startTime;
            if (elapsed < duration) {
                const decay = 1 - (elapsed / duration);
                this.shakeOffset.x = (Math.random() - 0.5) * this.shakeIntensity * decay * 2;
                this.shakeOffset.y = (Math.random() - 0.5) * this.shakeIntensity * decay * 2;
                requestAnimationFrame(updateShake);
            } else {
                this.shakeOffset.x = 0;
                this.shakeOffset.y = 0;
                this.shakeIntensity = 0;
            }
        };

        updateShake();
    }

    drawBoard(board, wallColor, invisibleWalls = false) {
        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);

        for (let y = 0; y < board.height; y++) {
            for (let x = 0; x < board.width; x++) {
                const tile = board.getTile(x, y);
                const px = x * TILE_SIZE;
                const py = y * TILE_SIZE;

                switch (tile) {
                    case TILES.WALL:
                        if (!invisibleWalls) {
                            this.ctx.fillStyle = wallColor;
                            this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                        } else {
                            // Invisible! But maybe a faint hint? No, pure memory test.
                        }
                        break;
                    case TILES.DOT:
                        this.ctx.fillStyle = COLORS.dot;
                        this.ctx.beginPath();
                        this.ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2, TILE_SIZE / 8, 0, Math.PI * 2);
                        this.ctx.fill();
                        break;
                    case TILES.POWER_PELLET:
                        this._drawPowerPellet(px, py);
                        break;
                    case TILES.SPEED_BOOST:
                        this._drawSpeedBoost(px, py, board.speedBoosts.find(b => b.x === x && b.y === y)?.active);
                        break;
                    case TILES.TELEPORTER_A:
                        this._drawTeleporter(px, py, '#a855f7'); // Purple
                        break;
                    case TILES.TELEPORTER_B:
                        this._drawTeleporter(px, py, '#3b82f6'); // Blue
                        break;
                }
            }
        }

        this.ctx.restore();
    }

    _drawPowerPellet(px, py) {
        const time = Date.now();
        const pulse = 0.7 + Math.sin(time / 200) * 0.3;
        const glowPulse = 15 + Math.sin(time / 150) * 8;
        const centerX = px + TILE_SIZE / 2;
        const centerY = py + TILE_SIZE / 2;

        // Outer glow ring
        this.ctx.fillStyle = COLORS.powerPellet + '40';
        this.ctx.shadowColor = COLORS.powerPellet;
        this.ctx.shadowBlur = glowPulse;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, (TILE_SIZE / 2.2) * pulse, 0, Math.PI * 2);
        this.ctx.fill();

        // Inner bright core
        this.ctx.fillStyle = COLORS.powerPellet;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, (TILE_SIZE / 3) * pulse, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.shadowBlur = 0;
    }

    _drawSpeedBoost(px, py, isActive = true) {
        if (!isActive) return;

        const pulse = 0.8 + Math.sin(Date.now() / 150) * 0.2;
        const centerX = px + TILE_SIZE / 2;
        const centerY = py + TILE_SIZE / 2;

        // Rotating lightning bolt effect
        this.ctx.save();
        this.ctx.translate(centerX, centerY);
        this.ctx.rotate(Date.now() / 500);

        this.ctx.fillStyle = COLORS.speedBoost;
        this.ctx.shadowColor = COLORS.speedBoost;
        this.ctx.shadowBlur = 8;

        // Draw a simple arrow/bolt shape
        const size = (TILE_SIZE / 3) * pulse;
        this.ctx.beginPath();
        this.ctx.moveTo(0, -size);
        this.ctx.lineTo(size * 0.5, 0);
        this.ctx.lineTo(0, size);
        this.ctx.lineTo(-size * 0.5, 0);
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowBlur = 0;
        this.ctx.restore();
    }

    _drawTeleporter(px, py, color) {
        const centerX = px + TILE_SIZE / 2;
        const centerY = py + TILE_SIZE / 2;
        const time = Date.now() / 300;

        this.ctx.save();

        // Outer rotating ring
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 2;
        this.ctx.shadowColor = color;
        this.ctx.shadowBlur = 10;

        for (let i = 0; i < 3; i++) {
            const offset = (time + i * (Math.PI * 2 / 3)) % (Math.PI * 2);
            const radius = TILE_SIZE / 3;
            const x = centerX + Math.cos(offset) * radius * 0.3;
            const y = centerY + Math.sin(offset) * radius * 0.3;

            this.ctx.beginPath();
            this.ctx.arc(x, y, 2, 0, Math.PI * 2);
            this.ctx.fillStyle = color;
            this.ctx.fill();
        }

        // Inner portal
        const innerPulse = 0.7 + Math.sin(time * 2) * 0.3;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, (TILE_SIZE / 4) * innerPulse, 0, Math.PI * 2);
        this.ctx.fillStyle = color + '40';  // Transparent
        this.ctx.fill();
        this.ctx.strokeStyle = color;
        this.ctx.stroke();

        this.ctx.shadowBlur = 0;
        this.ctx.restore();
    }

    drawPacman(pacman, isBoosted = false) {
        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);

        const bobOffset = pacman.direction === 'STOP' ? 0 : Math.sin(pacman.animationTimer / 4) * 2;
        const mouthAngle = pacman.direction === 'STOP'
            ? 0.1 * Math.PI
            : (0.5 + Math.sin(pacman.animationTimer / 4) * 0.5) * 0.25 * Math.PI;

        this.ctx.save();
        this.ctx.translate(
            pacman.position.x + TILE_SIZE / 2,
            pacman.position.y + TILE_SIZE / 2 + bobOffset
        );

        // Rotation based on direction
        const rotations = {
            'RIGHT': 0,
            'DOWN': Math.PI / 2,
            'LEFT': Math.PI,
            'UP': Math.PI * 1.5,
            'STOP': 0
        };
        this.ctx.rotate(rotations[pacman.direction] || 0);

        // Death animation transforms
        const deathScale = pacman.deathScale !== undefined ? pacman.deathScale : 1;
        const deathRotation = pacman.deathRotation || 0;
        this.ctx.rotate(deathRotation);
        this.ctx.scale(deathScale, deathScale);

        // Glow effect (stronger when boosted)
        this.ctx.shadowColor = isBoosted ? COLORS.speedBoost : COLORS.pacman;
        this.ctx.shadowBlur = isBoosted ? 25 : 15;

        // Draw Pac-Man (different color when boosted)
        this.ctx.fillStyle = isBoosted ? '#86efac' : pacman.color;  // Lighter green when boosted
        this.ctx.beginPath();
        this.ctx.arc(0, 0, TILE_SIZE / 2 - 2, mouthAngle, Math.PI * 2 - mouthAngle);
        this.ctx.lineTo(0, 0);
        this.ctx.closePath();
        this.ctx.fill();

        // Speed lines when boosted
        if (isBoosted && pacman.direction !== 'STOP') {
            this.ctx.strokeStyle = COLORS.speedBoost;
            this.ctx.lineWidth = 1;
            for (let i = 0; i < 3; i++) {
                const offset = -10 - i * 5;
                this.ctx.beginPath();
                this.ctx.moveTo(offset, -3 + i * 3);
                this.ctx.lineTo(offset - 8, -3 + i * 3);
                this.ctx.stroke();
            }
        }

        this.ctx.shadowBlur = 0;
        this.ctx.restore();
        this.ctx.restore();
    }

    drawGhost(ghost, frightenedTimer = null, frightenedDuration = TIMINGS.frightenedDefault, isBoss = false) {
        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);

        const TILE_MID = TILE_SIZE / 2;
        const GHOST_RADIUS = isBoss ? TILE_MID : TILE_MID - 2;  // Boss ghost slightly larger
        const bobOffset = Math.sin(ghost.animationTimer / 6) * 2;
        const yPos = ghost.position.y + bobOffset;

        // Draw just eyes for eaten ghost
        if (ghost.mode === 'EATEN') {
            this._drawGhostEyes(ghost.position.x, yPos, ghost.direction);
            this.ctx.restore();
            return;
        }

        // Determine color
        const isFrightened = ghost.mode === 'FRIGHTENED';
        let isFrightenedFlashing = false;
        let frightenedShake = { x: 0, y: 0 };

        if (isFrightened && frightenedTimer) {
            const timeElapsed = Date.now() - frightenedTimer.startTime;
            const timeRemaining = frightenedDuration - timeElapsed;
            if (timeRemaining < 3000) {
                isFrightenedFlashing = Math.floor(ghost.animationTimer / 10) % 2 === 0;
                // Add shake when power almost out
                const shakeIntensity = (1 - timeRemaining / 3000) * 3;
                frightenedShake.x = (Math.random() - 0.5) * shakeIntensity;
                frightenedShake.y = (Math.random() - 0.5) * shakeIntensity;
            }
        }

        // Apply frightened shake
        this.ctx.translate(frightenedShake.x, frightenedShake.y);
        let bodyColor;
        if (isFrightened) {
            bodyColor = isFrightenedFlashing ? COLORS.frightenedFlash : COLORS.frightenedGhost;
        } else if (isBoss) {
            bodyColor = COLORS.ghosts.boss;
        } else {
            bodyColor = ghost.color;
        }

        // Boss ghost glow
        if (isBoss && !isFrightened) {
            this.ctx.shadowColor = COLORS.ghosts.boss;
            this.ctx.shadowBlur = 15;
        }

        // Body
        this.ctx.fillStyle = bodyColor;
        this.ctx.beginPath();
        this.ctx.arc(ghost.position.x + TILE_MID, yPos + TILE_MID, GHOST_RADIUS, Math.PI, 0);

        // Wavy bottom
        const bottomY = yPos + TILE_SIZE - 2;
        this.ctx.lineTo(ghost.position.x + TILE_SIZE - 2, bottomY);
        for (let i = 0; i < 3; i++) {
            const x = ghost.position.x + TILE_SIZE - 2 - (i * TILE_SIZE / 3);
            const peak = (i % 2 === 0) ? -4 : 4;
            this.ctx.quadraticCurveTo(x - (TILE_SIZE / 6), bottomY + peak, x - (TILE_SIZE / 3), bottomY);
        }
        this.ctx.closePath();
        this.ctx.fill();

        this.ctx.shadowBlur = 0;

        // Boss crown
        if (isBoss && !isFrightened) {
            this._drawBossCrown(ghost.position.x, yPos);
        }

        // Eyes
        if (isFrightened) {
            this._drawFrightenedFace(ghost.position.x, yPos, isFrightenedFlashing);
        } else {
            this._drawGhostEyes(ghost.position.x, yPos, ghost.direction);
        }

        this.ctx.restore();
    }

    _drawBossCrown(x, y) {
        const centerX = x + TILE_SIZE / 2;
        const topY = y + 2;

        this.ctx.fillStyle = '#fbbf24';  // Gold
        this.ctx.beginPath();
        this.ctx.moveTo(centerX - 6, topY + 5);
        this.ctx.lineTo(centerX - 6, topY);
        this.ctx.lineTo(centerX - 3, topY + 3);
        this.ctx.lineTo(centerX, topY - 2);
        this.ctx.lineTo(centerX + 3, topY + 3);
        this.ctx.lineTo(centerX + 6, topY);
        this.ctx.lineTo(centerX + 6, topY + 5);
        this.ctx.closePath();
        this.ctx.fill();
    }

    _drawGhostEyes(x, y, direction) {
        const TILE_MID = TILE_SIZE / 2;
        const eyeX1 = x + TILE_MID - 5;
        const eyeX2 = x + TILE_MID + 5;
        const eyeY = y + TILE_MID - 3;

        // White part
        this.ctx.fillStyle = 'white';
        this.ctx.beginPath();
        this.ctx.arc(eyeX1, eyeY, 4, 0, Math.PI * 2);
        this.ctx.arc(eyeX2, eyeY, 4, 0, Math.PI * 2);
        this.ctx.fill();

        // Pupils
        let pupilOffsetX = 0, pupilOffsetY = 0;
        if (direction === 'LEFT') pupilOffsetX = -2;
        if (direction === 'RIGHT') pupilOffsetX = 2;
        if (direction === 'UP') pupilOffsetY = -2;
        if (direction === 'DOWN') pupilOffsetY = 2;

        this.ctx.fillStyle = '#000';
        this.ctx.beginPath();
        this.ctx.arc(eyeX1 + pupilOffsetX, eyeY + pupilOffsetY, 1.5, 0, Math.PI * 2);
        this.ctx.arc(eyeX2 + pupilOffsetX, eyeY + pupilOffsetY, 1.5, 0, Math.PI * 2);
        this.ctx.fill();
    }

    _drawFrightenedFace(x, y, isFlashing) {
        const TILE_MID = TILE_SIZE / 2;
        const eyeX1 = x + TILE_MID - 5;
        const eyeX2 = x + TILE_MID + 5;
        const eyeY = y + TILE_MID - 3;

        // Small white dots for eyes
        this.ctx.fillStyle = 'white';
        this.ctx.beginPath();
        this.ctx.arc(eyeX1, eyeY, 3, 0, Math.PI * 2);
        this.ctx.arc(eyeX2, eyeY, 3, 0, Math.PI * 2);
        this.ctx.fill();

        // Wavy mouth
        this.ctx.strokeStyle = isFlashing ? COLORS.frightenedGhost : 'white';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        const mouthY = eyeY + 6;
        this.ctx.moveTo(eyeX1 - 2, mouthY);
        for (let i = 0; i < 3; i++) {
            const mx = eyeX1 - 2 + (i * 6);
            const peak = (i % 2 === 0) ? 2 : -2;
            this.ctx.lineTo(mx + 3, mouthY + peak);
        }
        this.ctx.stroke();
    }

    drawScorePopups(popups) {
        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);

        this.ctx.font = 'bold 14px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#fff';
        this.ctx.textAlign = 'center';
        this.ctx.shadowColor = '#fff';
        this.ctx.shadowBlur = 5;

        popups.forEach(popup => {
            this.ctx.fillText(
                popup.value.toString(),
                popup.position.x + TILE_SIZE / 2,
                popup.position.y + TILE_SIZE / 2
            );
        });

        this.ctx.shadowBlur = 0;
        this.ctx.restore();
    }

    drawBonusFruit(fruit, position) {
        if (!fruit || !position) return;

        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);

        // Hover animation
        const hover = Math.sin(Date.now() / 300) * 2;

        this.ctx.font = `${TILE_SIZE}px serif`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(
            fruit.emoji,
            position.x + TILE_SIZE / 2,
            position.y + TILE_SIZE / 2 + hover
        );

        this.ctx.restore();
    }

    // Draw darkness overlay with hole for Pac-Man
    drawDarkModeOverlay(pacman, flashlightRadius = 3.5) {
        const ctx = this.ctx;
        const pacX = pacman.position.x + TILE_SIZE / 2 + this.shakeOffset.x;
        const pacY = pacman.position.y + TILE_SIZE / 2 + this.shakeOffset.y;
        const radius = TILE_SIZE * flashlightRadius;

        ctx.save();
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.rect(0, 0, this.canvas.width, this.canvas.height);
        ctx.arc(pacX, pacY, radius, 0, Math.PI * 2, true); // Cutout hole
        ctx.fill();
        ctx.restore();
    }

    // Draw particles
    drawParticles(particleSystem) {
        this.ctx.save();
        this.ctx.translate(this.shakeOffset.x, this.shakeOffset.y);
        particleSystem.draw(this.ctx);
        this.ctx.restore();
    }
}

export default Renderer;

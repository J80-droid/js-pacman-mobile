"use strict";

import { gsap } from 'gsap';
import { soundManager } from './SoundManager.js';
import { COLORS } from './constants.js';

/**
 * Enhanced Intermission Manager
 * Displays cinema-style cutscenes between levels with canvas animation
 */
export class IntermissionManager {
    constructor() {
        this.overlay = null;
        this.canvas = null;
        this.ctx = null;
        this.isActive = false;
        this.animationFrame = 0;
        this.init();
    }

    init() {
        // Create Overlay
        this.overlay = document.createElement('div');
        this.overlay.id = 'intermission-overlay';
        Object.assign(this.overlay.style, {
            position: 'absolute',
            top: '0',
            left: '0',
            width: '100%',
            height: '100%',
            backgroundColor: 'black',
            zIndex: '1000',
            display: 'none',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            overflow: 'hidden',
            opacity: '0',
            pointerEvents: 'none'
        });

        // Canvas for sprite animation
        this.canvas = document.createElement('canvas');
        this.canvas.width = 600;
        this.canvas.height = 200;
        this.canvas.style.imageRendering = 'pixelated';
        this.ctx = this.canvas.getContext('2d');

        // Title text
        this.title = document.createElement('div');
        Object.assign(this.title.style, {
            fontFamily: "'Press Start 2P', monospace",
            fontSize: '1.2rem',
            color: COLORS.pacman,
            marginBottom: '20px',
            letterSpacing: '3px'
        });
        this.title.textContent = 'COFFEE BREAK';

        this.overlay.appendChild(this.title);
        this.overlay.appendChild(this.canvas);
        document.body.appendChild(this.overlay);
    }

    async play(level) {
        if (this.isActive) return;
        this.isActive = true;
        this.overlay.style.pointerEvents = 'auto';

        // Cycle scenes: Level 1->CHASE, 2->GIANT, 3->PATCH, 4->CHASE...
        const sceneIndex = (level - 1) % 3;
        const scenes = ['CHASE', 'GIANT', 'PATCH'];
        const sceneType = scenes[sceneIndex];

        // Update title to be more celebratory
        this.title.innerHTML = `
            <div style="font-size: 0.8rem; opacity: 0.7; margin-bottom: 5px;">LEVEL ${level}</div>
            <div style="font-size: 1.4rem;">COMPLETE!</div>
        `;

        // Show Overlay with GSAP
        this.overlay.style.display = 'flex';
        await gsap.to(this.overlay, { opacity: 1, duration: 0.5 });

        // Play scene
        if (sceneType === 'CHASE') {
            await this.playChaseScene();
        } else if (sceneType === 'GIANT') {
            await this.playGiantScene();
        } else if (sceneType === 'PATCH') {
            await this.playPatchScene();
        }

        // Hide Overlay
        await gsap.to(this.overlay, { opacity: 0, duration: 0.5 });
        this.overlay.style.display = 'none';
        this.isActive = false;
        this.overlay.style.pointerEvents = 'none';
    }

    // Scene 1: Pac-Man chases frightened ghost across screen
    playChaseScene() {
        return new Promise(resolve => {
            const w = this.canvas.width;
            const h = this.canvas.height;
            let frame = 0;
            const state = { pacX: -150, ghostX: -50 };

            // Use GSAP for the core movement logic to get smooth easing and consistent timing
            gsap.to(state, {
                ghostX: w + 100,
                pacX: w,
                duration: 4.5,
                ease: "none",
                onUpdate: () => {
                    this.ctx.fillStyle = 'black';
                    this.ctx.fillRect(0, 0, w, h);

                    // Draw frightened ghost (blue) - looking right
                    this.drawGhost(state.ghostX, h / 2 - 20, '#2121ff', frame, 1, 1);

                    // Draw Pac-Man chasing - looking right
                    this.drawPacman(state.pacX, h / 2 - 20, 1, frame);

                    frame++;
                },
                onComplete: resolve
            });
        });
    }

    // Scene 2: Giant ghost chases tiny Pac-Man
    playGiantScene() {
        return new Promise(resolve => {
            const w = this.canvas.width;
            const h = this.canvas.height;
            let frame = 0;
            const state = { pacX: w + 50, ghostX: w + 250 };

            gsap.to(state, {
                pacX: -150,
                ghostX: -250,
                duration: 5,
                ease: "power1.inOut",
                onUpdate: () => {
                    this.ctx.fillStyle = 'black';
                    this.ctx.fillRect(0, 0, w, h);

                    // Draw giant Blinky (red) - looking left
                    this.drawGhost(state.ghostX, h / 2 - 50, '#ff0000', frame, 3.5, -1);

                    // Draw tiny Pac-Man running away - looking left
                    this.drawPacman(state.pacX, h / 2 - 10, -1, frame, 0.7);

                    frame++;
                },
                onComplete: resolve
            });
        });
    }

    // Scene 3: Ghost's patch falls off revealing vulnerability
    playPatchScene() {
        return new Promise(resolve => {
            const w = this.canvas.width;
            const h = this.canvas.height;
            let frame = 0;
            const state = { ghostX: -50, patchY: 0, isScared: false };
            const centerX = w / 2 - 20;

            const tl = gsap.timeline({
                onUpdate: () => {
                    this.ctx.fillStyle = 'black';
                    this.ctx.fillRect(0, 0, w, h);

                    const color = state.isScared ? '#2121ff' : '#ff0000';
                    this.drawGhost(state.ghostX, h / 2 - 20, color, frame, 1, state.isScared ? -1 : 1, state.isScared);

                    if (state.patchX !== undefined) {
                        // Draw falling patch
                        this.ctx.fillStyle = '#ff0000';
                        this.ctx.fillRect(state.patchX, h / 2 - 5 + state.patchY, 15, 10);
                    }
                    frame++;
                },
                onComplete: resolve
            });

            // 1. Walk to center
            tl.to(state, { ghostX: centerX, duration: 2, ease: "power1.out" });

            // 2. Pause and "hook" (implied by timing)
            tl.to({}, { duration: 0.5 });

            // 3. Patch falls
            tl.add(() => { state.patchX = state.ghostX + 15; });
            tl.to(state, { patchY: 60, duration: 1.5, ease: "bounce.out" });

            // 4. Ghost turns blue and looks shocked
            tl.add(() => { state.isScared = true; }, "-=1");
            tl.to(state, { ghostX: w + 100, duration: 1.5, ease: "power2.in", delay: 1 });
        });
    }

    // Draw Pac-Man sprite
    drawPacman(x, y, direction, frame, scale = 1) {
        const ctx = this.ctx;
        const size = 40 * scale;
        // Smoother mouth animation using sine
        const mouthAngle = (Math.sin(frame * 0.25) + 1) * 0.4;

        ctx.save();
        ctx.translate(x + size / 2, y + size / 2);
        if (direction < 0) ctx.scale(-1, 1);

        ctx.fillStyle = COLORS.pacman;
        ctx.beginPath();
        ctx.arc(0, 0, size / 2, mouthAngle, Math.PI * 2 - mouthAngle);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        // Eye
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(size * 0.1, -size * 0.25, size * 0.05, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // Draw Ghost sprite
    drawGhost(x, y, color, frame, scale = 1, lookDir = 1, isScared = false) {
        const ctx = this.ctx;
        const size = 40 * scale;
        // Animated legs (pootjes)
        const legMovement = Math.sin(frame * 0.3) * 3 * scale;

        ctx.save();
        ctx.translate(x, y);

        // Body (top half circle)
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, Math.PI, 0, false);

        // Sides
        ctx.lineTo(size, size);

        // Animated Bottom wave (legs)
        const segments = 4;
        const segmentWidth = size / segments;
        for (let i = 0; i <= segments; i++) {
            const waveX = size - (i * segmentWidth);
            const waveY = size + (i % 2 === 0 ? 4 * scale : -2 * scale) + (Math.sin(frame * 0.4 + i) * 2 * scale);
            ctx.lineTo(waveX, waveY);
        }

        ctx.lineTo(0, size);
        ctx.closePath();
        ctx.fill();

        if (!isScared) {
            // Eyes look in travel direction
            const eyeOffsetX = lookDir * 4 * scale;

            // White part of eyes
            ctx.fillStyle = 'white';
            ctx.beginPath();
            ctx.arc(size * 0.3 + eyeOffsetX, size * 0.4, size * 0.15, 0, Math.PI * 2);
            ctx.arc(size * 0.7 + eyeOffsetX, size * 0.4, size * 0.15, 0, Math.PI * 2);
            ctx.fill();

            // Pupils
            ctx.fillStyle = '#0000aa';
            ctx.beginPath();
            ctx.arc(size * 0.35 + eyeOffsetX * 1.5, size * 0.4, size * 0.08, 0, Math.PI * 2);
            ctx.arc(size * 0.75 + eyeOffsetX * 1.5, size * 0.4, size * 0.08, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // "Shocked" frightened face
            ctx.fillStyle = 'white';
            // Large white circles for wide eyes
            ctx.beginPath();
            ctx.arc(size * 0.3, size * 0.4, size * 0.18, 0, Math.PI * 2);
            ctx.arc(size * 0.7, size * 0.4, size * 0.18, 0, Math.PI * 2);
            ctx.fill();

            // Tiny pupils in middle
            ctx.fillStyle = '#0000aa';
            ctx.beginPath();
            ctx.arc(size * 0.3, size * 0.4, size * 0.05, 0, Math.PI * 2);
            ctx.arc(size * 0.7, size * 0.4, size * 0.05, 0, Math.PI * 2);
            ctx.fill();

            // Squiggly mouth
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2 * scale;
            ctx.beginPath();
            ctx.moveTo(size * 0.3, size * 0.75);
            for (let i = 1; i <= 5; i++) {
                ctx.lineTo(size * (0.3 + i * 0.08), size * (0.75 + (i % 2 === 0 ? 0.05 : -0.05)));
            }
            ctx.stroke();
        }

        ctx.restore();
    }
}

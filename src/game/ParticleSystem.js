"use strict";

/**
 * Particle System - Visual effects for dots, power pellets, ghost eating
 */

export class Particle {
    constructor(x, y, color, options = {}) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = options.size || 3;
        this.speedX = options.speedX || (Math.random() - 0.5) * 4;
        this.speedY = options.speedY || (Math.random() - 0.5) * 4;
        this.life = options.life || 1;
        this.decay = options.decay || 0.02;
        this.gravity = options.gravity || 0;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.speedY += this.gravity;
        this.life -= this.decay;
        this.size *= 0.98;
        return this.life > 0 && this.size > 0.5;
    }

    draw(ctx) {
        // Basic draw without internal save/restore
        // Caller should set group properties like shadow/alpha
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

export class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    // Dot eaten - small yellow burst
    emitDotEaten(x, y) {
        for (let i = 0; i < 6; i++) {
            this.particles.push(new Particle(x, y, '#fde047', {
                size: 2,
                decay: 0.04,
                speedX: (Math.random() - 0.5) * 3,
                speedY: (Math.random() - 0.5) * 3
            }));
        }
    }

    // Power pellet - larger dramatic burst
    emitPowerPellet(x, y) {
        for (let i = 0; i < 20; i++) {
            const angle = (Math.PI * 2 * i) / 20;
            const speed = 2 + Math.random() * 2;
            this.particles.push(new Particle(x, y, '#facc15', {
                size: 4 + Math.random() * 2,
                decay: 0.02,
                speedX: Math.cos(angle) * speed,
                speedY: Math.sin(angle) * speed
            }));
        }
        // Add some white sparkles
        for (let i = 0; i < 10; i++) {
            this.particles.push(new Particle(x, y, '#ffffff', {
                size: 2,
                decay: 0.03,
                speedX: (Math.random() - 0.5) * 6,
                speedY: (Math.random() - 0.5) * 6
            }));
        }
    }

    // Ghost eaten - ghost color burst
    emitGhostEaten(x, y, color) {
        for (let i = 0; i < 25; i++) {
            this.particles.push(new Particle(x, y, color, {
                size: 3 + Math.random() * 3,
                decay: 0.015,
                speedX: (Math.random() - 0.5) * 8,
                speedY: (Math.random() - 0.5) * 8
            }));
        }
        // Blue frightened color particles
        for (let i = 0; i < 15; i++) {
            this.particles.push(new Particle(x, y, '#2563eb', {
                size: 2,
                decay: 0.02,
                speedX: (Math.random() - 0.5) * 6,
                speedY: (Math.random() - 0.5) * 6
            }));
        }
    }

    // Pacman death - dramatic red/yellow burst
    emitDeath(x, y) {
        const colors = ['#facc15', '#ef4444', '#f97316'];
        for (let i = 0; i < 40; i++) {
            const color = colors[Math.floor(Math.random() * colors.length)];
            this.particles.push(new Particle(x, y, color, {
                size: 3 + Math.random() * 4,
                decay: 0.01,
                speedX: (Math.random() - 0.5) * 10,
                speedY: (Math.random() - 0.5) * 10,
                gravity: 0.1
            }));
        }
    }

    // Speed boost pickup
    emitSpeedBoost(x, y) {
        for (let i = 0; i < 15; i++) {
            const angle = (Math.PI * 2 * i) / 15;
            this.particles.push(new Particle(x, y, '#22c55e', {
                size: 3,
                decay: 0.025,
                speedX: Math.cos(angle) * 3,
                speedY: Math.sin(angle) * 3
            }));
        }
    }

    // Teleport effect
    emitTeleport(x, y, isEntry = true) {
        const color = isEntry ? '#a855f7' : '#3b82f6';
        for (let i = 0; i < 20; i++) {
            const angle = (Math.PI * 2 * i) / 20;
            const speed = isEntry ? 0 : 3;
            this.particles.push(new Particle(x, y, color, {
                size: 3,
                decay: isEntry ? 0.05 : 0.03,
                speedX: isEntry ? (Math.random() - 0.5) * 2 : Math.cos(angle) * speed,
                speedY: isEntry ? Math.random() * -3 : Math.sin(angle) * speed
            }));
        }
    }

    // Ghost trail - called every frame for frightened/moving ghosts
    emitGhostTrail(x, y, color) {
        if (Math.random() > 0.3) return; // Don't emit every frame
        this.particles.push(new Particle(x, y, color, {
            size: 2,
            decay: 0.05,
            speedX: 0,
            speedY: 0
        }));
    }

    // Level complete - vibrant confetti across the screen
    emitLevelCompleteConfetti(width, height) {
        const colors = ['#fde047', '#ef4444', '#f472b6', '#60a5fa', '#22c55e', '#ffffff'];
        for (let i = 0; i < 150; i++) {
            const x = Math.random() * width;
            const y = -20; // Start just above screen
            const color = colors[Math.floor(Math.random() * colors.length)];

            this.particles.push(new Particle(x, y, color, {
                size: 3 + Math.random() * 4,
                decay: 0.005 + Math.random() * 0.01,
                speedX: (Math.random() - 0.5) * 6,
                speedY: 2 + Math.random() * 10,
                gravity: 0.15,
                life: 1.5 + Math.random()
            }));
        }
    }

    // Fruit collected
    emitFruitCollected(x, y) {
        const colors = ['#ef4444', '#22c55e', '#f97316', '#eab308', '#a855f7'];
        for (let i = 0; i < 30; i++) {
            const color = colors[Math.floor(Math.random() * colors.length)];
            this.particles.push(new Particle(x, y, color, {
                size: 2 + Math.random() * 3,
                decay: 0.015,
                speedX: (Math.random() - 0.5) * 8,
                speedY: (Math.random() - 0.5) * 8 - 2,
                gravity: 0.05
            }));
        }
    }

    update() {
        this.particles = this.particles.filter(p => p.update());
    }

    draw(ctx) {
        if (this.particles.length === 0) return;

        // Group particles by color for efficient rendering
        const groups = this.particles.reduce((acc, p) => {
            if (!acc[p.color]) acc[p.color] = [];
            acc[p.color].push(p);
            return acc;
        }, {});

        ctx.save();
        for (const [color, particles] of Object.entries(groups)) {
            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 5;

            particles.forEach(p => {
                ctx.globalAlpha = p.life;
                p.draw(ctx);
            });
        }
        ctx.restore();
    }

    clear() {
        this.particles = [];
    }
}

export default ParticleSystem;

"use strict";

/**
 * Sound Manager - Web Audio API + Howler.js for retro game sounds
 * Uses dynamic imports to avoid AudioContext warnings on page load
 */

import { Howl } from 'howler';

// Tone.js will be loaded dynamically on first user interaction
let Tone = null;

export class SoundManager {
    constructor() {
        this.enabled = true;
        this.volume = 0.5;
        this.initialized = false;
        this.toneLoaded = false;

        // Retro Mode (Samples vs Synth)
        this.useOriginalSounds = localStorage.getItem('pacmanRetroAudio') === 'true';

        // Synths (Tone.js) - initialized after dynamic load
        this.wakaSynth = null;
        this.powerSynth = null;
        this.ghostSynth = null;
        this.sirenOsc = null;
        this.reverb = null;

        // Samples (Howler.js)
        this.samples = {
            waka: null,
            death: null,
            power: null,
            intro: null,
            eatGhost: null,
            levelComplete: null
        };

        // Settings
        this.sirenEnabled = localStorage.getItem('pacmanSiren') === 'true';
        this.dotsEatenRatio = 0;
    }

    /**
     * Dynamically load Tone.js only when needed (on user gesture)
     */
    async loadTone() {
        if (this.toneLoaded) return Tone;

        try {
            const ToneModule = await import('tone');
            Tone = ToneModule;
            this.toneLoaded = true;
            console.log('🎵 Tone.js loaded dynamically');
            return Tone;
        } catch (err) {
            console.error('Failed to load Tone.js:', err);
            return null;
        }
    }

    async init() {
        if (this.initialized) return;

        // Load Tone.js dynamically first
        await this.loadTone();

        if (!Tone) {
            console.warn('Tone.js not available, using fallback audio');
            this.initialized = true;
            return;
        }

        await Tone.start();

        // Master FX
        this.reverb = new Tone.Reverb({ decay: 1.5, wet: 0.2 }).toDestination();
        const limiter = new Tone.Limiter(-1).connect(this.reverb);

        // Waka Synth (Percussive)
        this.wakaSynth = new Tone.MembraneSynth({
            pitchDecay: 0.05,
            octaves: 4,
            oscillator: { type: "square" },
            envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.1 }
        }).connect(limiter);

        // Power Pellet (Wobble)
        this.powerSynth = new Tone.AMSynth({
            harmonicity: 2.5,
            oscillator: { type: "sawtooth" },
            envelope: { attack: 0.1, decay: 0.1, sustain: 1, release: 0.5 },
            modulation: { type: "square", frequency: 10 }
        }).connect(limiter);

        // Ghost Ambience / Siren
        this.sirenOsc = new Tone.Oscillator({ type: "triangle", volume: -10 }).connect(limiter);

        // General SFX
        this.ghostSynth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "square" },
            envelope: { attack: 0.01, decay: 0.1, sustain: 0.1, release: 1 }
        }).connect(limiter);

        // Load Retro Samples (Howler.js)
        this.loadRetroSamples();

        this.initialized = true;
        console.log('🔊 Tone.js Audio Engine Ready');
    }

    loadRetroSamples() {
        // Generate retro waveform samples programmatically using AudioContext
        // These are authentic 8-bit style chirps based on original Pac-Man arcade sounds
        const basePath = '/sounds/';

        // Create samples using inline data URLs for guaranteed availability
        // Waka: Quick 8-bit chirp
        this.samples.waka = new Howl({
            src: [basePath + 'waka.mp3', basePath + 'waka.wav'],
            volume: this.volume,
            preload: true,
            onloaderror: () => {
                console.warn('Retro waka sample not found, using synth fallback');
                this.samples.waka = null;
            }
        });

        this.samples.death = new Howl({
            src: [basePath + 'death.mp3', basePath + 'death.wav'],
            volume: this.volume,
            preload: true,
            onloaderror: () => this.samples.death = null
        });

        this.samples.power = new Howl({
            src: [basePath + 'power.mp3', basePath + 'power.wav'],
            volume: this.volume,
            preload: true,
            onloaderror: () => this.samples.power = null
        });

        this.samples.eatGhost = new Howl({
            src: [basePath + 'eat_ghost.mp3', basePath + 'eat_ghost.wav'],
            volume: this.volume,
            preload: true,
            onloaderror: () => this.samples.eatGhost = null
        });

        this.samples.intro = new Howl({
            src: [basePath + 'intro.mp3', basePath + 'intro.wav'],
            volume: this.volume,
            preload: true,
            onloaderror: () => this.samples.intro = null
        });

        console.log('🎵 Retro samples loading...');
    }

    // --- Dynamic Siren Logic ---

    // --- Dynamic Siren ---
    startSiren() {
        if (!this.enabled || !this.sirenEnabled || !this.sirenOsc) return;
        if (this.sirenOsc.state === 'started') return;

        this.sirenOsc.start();
        this.updateSiren(0);
    }

    updateSiren(eatenPercentage) {
        if (!this.sirenOsc) return;
        // Pitch rises from 200Hz to 400Hz
        const newFreq = 200 + (eatenPercentage * 200);
        this.sirenOsc.frequency.rampTo(newFreq, 0.5);
        this.dotsEatenRatio = eatenPercentage;
    }

    stopSiren() {
        if (this.sirenOsc && this.sirenOsc.state === 'started') {
            this.sirenOsc.stop();
        }
        if (this.sirenInterval) {
            clearTimeout(this.sirenInterval);
            this.sirenInterval = null;
        }
    }

    // Create a simple oscillator-based sound
    playTone(frequency, duration, type = 'square', volumeMultiplier = 1) {
        if (!this.enabled || !this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

        gainNode.gain.setValueAtTime(this.volume * volumeMultiplier, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    // --- Original Arcade Synthesis ---

    playOriginalEat() {
        if (!this.enabled || !this.audioContext) return;
        const now = this.audioContext.currentTime;
        const duration = 0.08;

        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        osc.type = 'square';
        // Rhythmic "waka" frequency sweep
        osc.frequency.setValueAtTime(250, now);
        osc.frequency.exponentialRampToValueAtTime(500, now + 0.04);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.08);

        gain.gain.setValueAtTime(this.volume * 0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

        osc.connect(gain);
        gain.connect(this.audioContext.destination);
        osc.start();
        osc.stop(now + duration);
    }

    playOriginalDeath() {
        if (!this.enabled || !this.audioContext) return;
        const now = this.audioContext.currentTime;

        // Classic descending "chirp-chirp-chirp"
        for (let i = 0; i < 12; i++) {
            const startTime = now + (i * 0.12);
            const duration = 0.1;

            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            osc.type = 'square';
            osc.frequency.setValueAtTime(1000 - (i * 80), startTime);
            osc.frequency.exponentialRampToValueAtTime(100, startTime + duration);

            gain.gain.setValueAtTime(this.volume * 0.4, startTime);
            gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

            osc.connect(gain);
            gain.connect(this.audioContext.destination);
            osc.start(startTime);
            osc.stop(startTime + duration);
        }
    }

    playOriginalIntro() {
        if (!this.enabled || !this.audioContext) return;
        const now = this.audioContext.currentTime;

        // Iconic intro notes (simplified sequence)
        const notes = [
            { f: 493.88, d: 0.1 }, { f: 987.77, d: 0.1 }, { f: 739.99, d: 0.1 }, { f: 622.25, d: 0.1 },
            { f: 987.77, d: 0.1 }, { f: 739.99, d: 0.1 }, { f: 622.25, d: 0.1 }, { f: 0, d: 0.05 },
            { f: 523.25, d: 0.1 }, { f: 1046.50, d: 0.1 }, { f: 783.99, d: 0.1 }, { f: 659.25, d: 0.1 },
            { f: 1046.50, d: 0.1 }, { f: 783.99, d: 0.1 }, { f: 659.25, d: 0.1 }
        ];

        let timeOffset = 0;
        notes.forEach(note => {
            if (note.f > 0) {
                const startTime = now + timeOffset;
                const osc = this.audioContext.createOscillator();
                const gain = this.audioContext.createGain();

                osc.type = 'square';
                osc.frequency.setValueAtTime(note.f, startTime);

                gain.gain.setValueAtTime(this.volume * 0.3, startTime);
                gain.gain.exponentialRampToValueAtTime(0.01, startTime + note.d);

                osc.connect(gain);
                gain.connect(this.audioContext.destination);
                osc.start(startTime);
                osc.stop(startTime + note.d);
            }
            timeOffset += note.d + 0.02;
        });
    }

    // --- Main Accessors ---

    // Waka-waka eating sound
    // --- SFX ---

    playEat() {
        if (!this.enabled) return;

        // Use Howler sample if in retro mode and sample loaded
        if (this.useOriginalSounds && this.samples.waka) {
            this.samples.waka.play();
            return;
        }

        // Fallback to Tone.js synth
        if (!this.wakaSynth || !Tone) return;
        this.wakaSynth.triggerAttackRelease("C3", "32n", Tone.now());
        this.wakaSynth.triggerAttackRelease("G2", "32n", Tone.now() + 0.1);
    }

    // Helper to play tone at specific time
    playToneAtTime(frequency, duration, startTime, type = 'square', volumeMultiplier = 1) {
        if (!this.enabled || !this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, startTime);

        gainNode.gain.setValueAtTime(this.volume * volumeMultiplier, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.start(startTime);
        oscillator.stop(startTime + duration);
    }

    // Power pellet - dramatic rising sound
    playPowerPellet() {
        if (!this.enabled) return;

        if (this.useOriginalSounds && this.samples.power) {
            this.samples.power.play();
            return;
        }

        if (!this.powerSynth || !Tone) return;
        const now = Tone.now();
        this.powerSynth.triggerAttackRelease("C4", "8n", now);
        this.powerSynth.triggerAttackRelease("E4", "8n", now + 0.15);
        this.powerSynth.triggerAttackRelease("G4", "8n", now + 0.3);
        this.powerSynth.triggerAttackRelease("C5", "4n", now + 0.45);
    }

    // Ghost eaten - satisfying crunch
    playGhostEaten() {
        if (!this.enabled) return;

        if (this.useOriginalSounds && this.samples.eatGhost) {
            this.samples.eatGhost.play();
            return;
        }

        if (!this.ghostSynth || !Tone) return;
        const now = Tone.now();
        this.ghostSynth.triggerAttackRelease(["C2", "F#2"], "16n", now);
        this.ghostSynth.triggerAttackRelease(["C4", "C5"], "32n", now + 0.05);
    }

    // Death sound - descending sad tones
    playDeath() {
        if (!this.enabled) return;

        if (this.useOriginalSounds && this.samples.death) {
            this.samples.death.play();
            return;
        }

        if (!this.ghostSynth || !Tone) return;
        const now = Tone.now();
        const notes = ["C4", "Bb3", "Ab3", "G3", "F3", "Eb3", "D3", "C3"];
        notes.forEach((note, i) => {
            this.ghostSynth.triggerAttackRelease(note, "16n", now + i * 0.1);
        });
    }

    // Level complete - victory fanfare
    playLevelComplete() {
        if (!this.enabled || !this.ghostSynth || !Tone) return;
        const now = Tone.now();
        const melody = ["C5", "E5", "G5", "C6"];
        melody.forEach((note, i) => {
            this.ghostSynth.triggerAttackRelease(note, "8n", now + i * 0.15);
        });
    }

    // Fruit collected
    playFruitCollected() {
        if (!this.enabled || !this.ghostSynth || !Tone) return;
        const now = Tone.now();
        this.ghostSynth.triggerAttackRelease(["A5", "E6", "A6"], "16n", now);
    }

    // Speed boost
    playSpeedBoost() {
        if (!this.enabled || !this.powerSynth || !Tone) return;
        const now = Tone.now();
        this.powerSynth.triggerAttackRelease("F5", "8n", now);
        this.powerSynth.frequency.rampTo("C6", 0.1);
    }

    // Teleport
    playTeleport() {
        if (!this.enabled) return;
        // Warp sound - quick frequency sweep
        if (!this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(2000, this.audioContext.currentTime + 0.2);

        gainNode.gain.setValueAtTime(this.volume * 0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.25);

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 0.25);
    }

    // Coin insert sound
    playCoin() {
        if (!this.enabled || !this.audioContext) return;
        const now = this.audioContext.currentTime;
        this.playToneAtTime(400, 0.05, now, 'square', 0.3);
        this.playToneAtTime(800, 0.15, now + 0.08, 'square', 0.3);
    }

    // Boss Appears (Tone.js)
    playBossAppears() {
        if (!this.enabled || !Tone) return;
        const synth = new Tone.PolySynth(Tone.Synth).toDestination();
        const now = Tone.now();
        synth.triggerAttackRelease(["C4", "E4", "G4", "C5"], "2n", now);
        synth.triggerAttackRelease(["C3", "C2"], "1n", now);
    }

    // Game start jingle
    playGameStart() {
        if (!this.enabled || !this.audioContext) return;
        if (this.useOriginalSounds) {
            this.playOriginalIntro();
        } else {
            const now = this.audioContext.currentTime;
            const melody = [262, 330, 392, 523, 392, 330, 262];
            melody.forEach((freq, i) => {
                this.playToneAtTime(freq, 0.12, now + (i * 0.1), 'square', 0.3);
            });
        }
    }

    // (Music removed - superseded by Intermissions)

    toggleSound() {
        this.enabled = !this.enabled;
        if (Tone) {
            if (!this.enabled) {
                Tone.Destination.mute = true;
            } else {
                Tone.Destination.mute = false;
            }
        }
        return this.enabled;
    }

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (Tone) {
            Tone.Destination.volume.value = Tone.gainToDb(this.volume);
        }
    }
}

export const soundManager = new SoundManager();

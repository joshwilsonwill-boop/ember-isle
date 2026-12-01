// Tiny procedural sounds through WebAudio: short oscillator blips, no audio
// files and no network. The context is created on the first user gesture,
// so the title screen stays silent until the player starts.
export function createSound() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(frequency, duration, type, volume, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    gather() {
      blip(520, 0.09, 'square', 0.05);
      setTimeout(() => blip(760, 0.08, 'square', 0.04), 60);
    },
    build() {
      blip(220, 0.12, 'triangle', 0.08, 330);
      setTimeout(() => blip(330, 0.12, 'triangle', 0.07, 440), 90);
    },
    eat() {
      blip(440, 0.1, 'sine', 0.08, 660);
    },
    hurt() {
      blip(180, 0.25, 'sawtooth', 0.07, 90);
    },
    howl() {
      blip(620, 0.7, 'sine', 0.035, 880);
      setTimeout(() => blip(880, 0.6, 'sine', 0.03, 620), 350);
    },
    denied() {
      blip(140, 0.12, 'square', 0.05);
    },
    dawn() {
      blip(392, 0.15, 'sine', 0.05, 523);
      setTimeout(() => blip(523, 0.2, 'sine', 0.05, 659), 120);
    },
  };
}

import confetti from 'canvas-confetti';

export function triggerMagicSparkles(event?: React.MouseEvent) {
  let x = 0.5;
  let y = 0.5;

  if (event) {
    x = event.clientX / window.innerWidth;
    y = event.clientY / window.innerHeight;
  }

  // Neon Magic Colors: Hot Pink, Violet, Bright Cyan, Golden Star, White Sparkle
  const colors = ['#ec4899', '#a855f7', '#06b6d4', '#f59e0b', '#ffffff', '#f43f5e'];

  confetti({
    particleCount: 35,
    spread: 60,
    origin: { x, y },
    colors: colors,
    ticks: 120,
    gravity: 0.8,
    decay: 0.92,
    scalar: 0.8,
    shapes: ['star', 'circle'],
  });
}

export function triggerBigCelebration() {
  const count = 200;
  const defaults = {
    origin: { y: 0.7 },
    colors: ['#ec4899', '#d946ef', '#8b5cf6', '#06b6d4', '#fbbf24']
  };

  function fire(particleRatio: number, opts: confetti.Options) {
    confetti({
      ...defaults,
      ...opts,
      particleCount: Math.floor(count * particleRatio)
    });
  }

  fire(0.25, {
    spread: 26,
    startVelocity: 55,
  });
  fire(0.2, {
    spread: 60,
  });
  fire(0.35, {
    spread: 100,
    decay: 0.91,
    scalar: 0.8
  });
  fire(0.1, {
    spread: 120,
    startVelocity: 25,
    decay: 0.92,
    scalar: 1.2
  });
  fire(0.1, {
    spread: 120,
    startVelocity: 45,
  });
}

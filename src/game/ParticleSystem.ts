interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  gravity: number;
  shape: 'circle' | 'star' | 'confetti' | 'ring';
}

interface FloatingBadge {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private badges: FloatingBadge[] = [];
  private confettiColors = ['#EF3340', '#1E7CF2', '#FFCA1A', '#1CB857', '#8E43F5', '#FF6B35', '#FFFFFF'];

  public clear(): void {
    this.particles = [];
    this.badges = [];
  }

  public spawnBurst(x: number, y: number, color: string, count = 22): void {
    // Expanding ring
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 24,
      color,
      alpha: 0.9,
      life: 0,
      maxLife: 0.55,
      rotation: 0,
      vRot: 0,
      gravity: 0,
      shape: 'ring',
    });

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 130 + Math.random() * 290;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 8 + Math.random() * 11,
        color: i % 3 === 0 ? '#FFE26A' : i % 3 === 1 ? '#FFFFFF' : color,
        alpha: 1,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
        gravity: 340,
        shape: i % 2 === 0 ? 'star' : 'circle',
      });
    }
  }

  public spawnStarBurst(x: number, y: number, count = 16): void {
    this.spawnBurst(x, y, '#FFCA1A', count);
  }

  public spawnConfettiRain(width: number, amount = 18): void {
    for (let i = 0; i < amount; i++) {
      this.particles.push({
        x: Math.random() * width,
        y: -20 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 140,
        vy: 140 + Math.random() * 180,
        size: 10 + Math.random() * 10,
        color: this.confettiColors[Math.floor(Math.random() * this.confettiColors.length)],
        alpha: 1,
        life: 0,
        maxLife: 4.2 + Math.random() * 1.8,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        gravity: 65,
        shape: 'confetti',
      });
    }
  }

  public spawnFloatingText(x: number, y: number, text: string, color = '#FFCA1A', scale = 1): void {
    this.badges.push({
      x,
      y,
      vy: -65,
      text,
      color,
      life: 0,
      maxLife: 1.35,
      scale,
    });
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const progress = p.life / p.maxLife;
      if (p.shape === 'ring') {
        p.size += dt * 360;
        p.alpha = 1 - progress;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
        p.alpha = progress > 0.7 ? (1 - progress) / 0.3 : 1;
      }
    }

    for (let i = this.badges.length - 1; i >= 0; i--) {
      const b = this.badges[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.badges.splice(i, 1);
        continue;
      }
      b.y += b.vy * dt;
      b.vy *= 0.94;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6 * p.alpha;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'circle') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'star') {
        ctx.fillStyle = p.color;
        drawMiniStar(ctx, 0, 0, p.size * 0.9, p.size * 0.42);
        ctx.fill();
      } else if (p.shape === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64);
      }

      ctx.restore();
    }

    for (const b of this.badges) {
      const progress = b.life / b.maxLife;
      const alpha = progress > 0.72 ? (1 - progress) / 0.28 : 1;
      const pop = progress < 0.16 ? 0.5 + (progress / 0.16) * 0.7 : 1.0;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(b.x, b.y);
      ctx.scale(b.scale * pop, b.scale * pop);
      ctx.font = '700 44px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#3B2305';
      ctx.lineJoin = 'round';
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
    }
  }
}

export function drawMiniStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  spikes = 5
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

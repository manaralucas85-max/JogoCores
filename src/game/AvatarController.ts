import { AvatarId, AvatarMood } from './types';

export interface AvatarDrawOptions {
  avatar: AvatarId;
  x: number;
  y: number;
  radius: number;
  time: number;
  mood: AvatarMood;
  lookTargetX: number;
  lookTargetY: number;
  accentColor: string;
}

/**
 * Draws charming 2.5D toy-plush avatars (Ursinho, Coelhinho, Gatinho, Dinossaurinho)
 * with breathing, head tilt, eye tracking, bounce, aura, and victory expressions.
 */
export class AvatarController {
  public static draw(ctx: CanvasRenderingContext2D, opts: AvatarDrawOptions): void {
    const { avatar, x, y, radius, time, mood, lookTargetX, lookTargetY, accentColor } = opts;

    // Breathing + mood animations
    let offsetY = Math.sin(time * 2.6 + x * 0.01) * 2.6;
    let tilt = Math.sin(time * 1.8 + y * 0.01) * 0.035;
    let scaleX = 1;
    let scaleY = 1;

    if (mood === 'celebrating') {
      const jump = Math.abs(Math.sin(time * 11.5));
      offsetY = -jump * radius * 0.32;
      tilt = Math.sin(time * 12) * 0.09;
      scaleX = 1 + (jump < 0.2 ? 0.08 : -0.04);
      scaleY = 1 + (jump < 0.2 ? -0.06 : 0.06);
    } else if (mood === 'victory') {
      const jump = Math.abs(Math.sin(time * 9.5));
      offsetY = -jump * radius * 0.38;
      tilt = Math.sin(time * 8.5) * 0.12;
      scaleX = 1.05;
      scaleY = 1.05;
    } else if (mood === 'curious') {
      tilt = Math.sin(time * 3.2) * 0.14 + 0.1;
      offsetY = Math.sin(time * 2.2) * 2;
    } else if (mood === 'almost_winning') {
      offsetY = Math.sin(time * 6) * 4.5 - 3;
    }

    // Eye tracking vector
    const dx = lookTargetX - x;
    const dy = lookTargetY - y;
    const dist = Math.hypot(dx, dy) || 1;
    const eyeShiftX = (dx / dist) * radius * 0.055;
    const eyeShiftY = (dy / dist) * radius * 0.045;

    ctx.save();
    ctx.translate(x, y);

    // Near-win or victory golden aura
    if (mood === 'almost_winning' || mood === 'victory') {
      const pulse = 0.72 + Math.sin(time * 7) * 0.22;
      const auraGrad = ctx.createRadialGradient(0, 0, radius * 0.65, 0, 0, radius * 1.45);
      auraGrad.addColorStop(0, mood === 'victory' ? `rgba(255, 215, 64, ${0.75 * pulse})` : `rgba(255, 224, 102, ${0.55 * pulse})`);
      auraGrad.addColorStop(1, 'rgba(255, 215, 64, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Circular medallion base
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 5, radius * 1.04, 0, Math.PI * 2);
    ctx.fill();

    const ringGrad = ctx.createLinearGradient(0, -radius, 0, radius);
    ringGrad.addColorStop(0, '#FFFFFF');
    ringGrad.addColorStop(1, accentColor);
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.04, 0, Math.PI * 2);
    ctx.fill();

    // Inner soft backdrop
    const bgGrad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.3, radius * 0.1, 0, 0, radius * 0.96);
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(1, '#FFF3D6');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Clip head slightly or let ears peek cleanly above!
    ctx.save();
    ctx.translate(0, offsetY + radius * 0.06);
    ctx.rotate(tilt);
    ctx.scale(scaleX, scaleY);

    switch (avatar) {
      case 'bear':
        drawBear(ctx, radius * 0.68, eyeShiftX, eyeShiftY, mood, time);
        break;
      case 'bunny':
        drawBunny(ctx, radius * 0.66, eyeShiftX, eyeShiftY, mood, time);
        break;
      case 'cat':
        drawCat(ctx, radius * 0.68, eyeShiftX, eyeShiftY, mood, time);
        break;
      case 'dino':
        drawDino(ctx, radius * 0.68, eyeShiftX, eyeShiftY, mood, time);
        break;
    }

    ctx.restore();

    // Small golden crown on victory
    if (mood === 'victory') {
      ctx.save();
      ctx.translate(0, offsetY - radius * 0.86);
      ctx.rotate(tilt * 0.7);
      drawTinyCrown(ctx, radius * 0.36);
      ctx.restore();
    }

    // Small floating "?" on curious miss
    if (mood === 'curious') {
      ctx.save();
      ctx.translate(radius * 0.8, -radius * 0.65 + Math.sin(time * 5) * 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#6B4200';
      ctx.lineWidth = 4;
      ctx.font = `700 ${Math.round(radius * 0.62)}px "Fredoka", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('?', 0, 0);
      ctx.fillText('?', 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}

function drawEyesAndCheeks(
  ctx: CanvasRenderingContext2D,
  r: number,
  ex: number,
  ey: number,
  mood: AvatarMood,
  time: number,
  eyeY = -0.06,
  eyeSpread = 0.36
): void {
  const blink = Math.sin(time * 1.45 + r) > 0.985;

  // Blush cheeks
  ctx.fillStyle = 'rgba(255, 118, 138, 0.48)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.48, r * 0.16, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.48, r * 0.16, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  const positions = [-r * eyeSpread, r * eyeSpread];
  for (const px of positions) {
    const py = r * eyeY;
    if (mood === 'celebrating' || mood === 'victory') {
      // Happy arc eyes
      ctx.strokeStyle = '#2A1A12';
      ctx.lineWidth = Math.max(3, r * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py + r * 0.04, r * 0.13, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else if (blink) {
      ctx.strokeStyle = '#2A1A12';
      ctx.lineWidth = Math.max(3, r * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - r * 0.12, py);
      ctx.lineTo(px + r * 0.12, py);
      ctx.stroke();
    } else {
      // Glossy expressive toy eye
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#261812';
      ctx.beginPath();
      ctx.arc(px + ex, py + ey, r * 0.115, 0, Math.PI * 2);
      ctx.fill();

      // Catchlight sparkles
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px + ex - r * 0.038, py + ey - r * 0.042, r * 0.042, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBear(
  ctx: CanvasRenderingContext2D,
  r: number,
  ex: number,
  ey: number,
  mood: AvatarMood,
  time: number
): void {
  // Round ears
  const earOffsets = [-r * 0.68, r * 0.68];
  for (const ox of earOffsets) {
    ctx.fillStyle = '#A96B3A';
    ctx.strokeStyle = '#6E3F1D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ox, -r * 0.62, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F2C096';
    ctx.beginPath();
    ctx.arc(ox, -r * 0.6, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head with plush gradient
  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
  grad.addColorStop(0, '#E3A166');
  grad.addColorStop(1, '#A96B3A');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#6E3F1D';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.96, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.fillStyle = '#FCE1C5';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.26, r * 0.4, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEyesAndCheeks(ctx, r, ex, ey, mood, time, -0.1, 0.36);

  // Nose
  ctx.fillStyle = '#4A2B16';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.16, r * 0.14, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.04, r * 0.13, r * 0.045, r * 0.025, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#4A2B16';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'curious') {
    ctx.arc(0, r * 0.38, r * 0.11, 0, Math.PI * 2);
  } else {
    ctx.arc(-r * 0.08, r * 0.28, r * 0.1, 0.1, Math.PI * 0.9);
    ctx.moveTo(0, r * 0.25);
    ctx.arc(r * 0.08, r * 0.28, r * 0.1, 0.1, Math.PI * 0.9);
  }
  ctx.stroke();
}

function drawBunny(
  ctx: CanvasRenderingContext2D,
  r: number,
  ex: number,
  ey: number,
  mood: AvatarMood,
  time: number
): void {
  // Long floppy-cute ears
  const earAngles = [-0.22, 0.22];
  const earXs = [-r * 0.42, r * 0.42];
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(earXs[i], -r * 0.72);
    ctx.rotate(earAngles[i] + Math.sin(time * 3 + i) * 0.05);
    ctx.fillStyle = '#F7F1F8';
    ctx.strokeStyle = '#B87EA8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.32, r * 0.24, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.28, r * 0.12, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Head
  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(1, '#F1DFF0');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#B87EA8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 0.08 * r, r * 0.94, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawEyesAndCheeks(ctx, r, ex, ey, mood, time, -0.02, 0.36);

  // Pink triangular nose
  ctx.fillStyle = '#EC4899';
  ctx.beginPath();
  ctx.moveTo(0, r * 0.28);
  ctx.lineTo(-r * 0.11, r * 0.14);
  ctx.lineTo(r * 0.11, r * 0.14);
  ctx.closePath();
  ctx.fill();

  // Happy mouth + cute tooth
  if (mood === 'celebrating' || mood === 'victory') {
    ctx.fillStyle = '#D9468F';
    ctx.beginPath();
    ctx.arc(0, r * 0.34, r * 0.16, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-r * 0.06, r * 0.34, r * 0.12, r * 0.08);
  } else {
    ctx.strokeStyle = '#7A426A';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.08, r * 0.3, r * 0.09, 0, Math.PI);
    ctx.arc(r * 0.08, r * 0.3, r * 0.09, 0, Math.PI);
    ctx.stroke();
  }
}

function drawCat(
  ctx: CanvasRenderingContext2D,
  r: number,
  ex: number,
  ey: number,
  mood: AvatarMood,
  time: number
): void {
  // Pointy ears
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#FFB238';
    ctx.strokeStyle = '#A85E00';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(side * r * 0.22, -r * 0.65);
    ctx.lineTo(side * r * 0.85, -r * 0.98);
    ctx.lineTo(side * r * 0.82, -r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFD0D8';
    ctx.beginPath();
    ctx.moveTo(side * r * 0.38, -r * 0.56);
    ctx.lineTo(side * r * 0.72, -r * 0.78);
    ctx.lineTo(side * r * 0.7, -r * 0.28);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.05);
  grad.addColorStop(0, '#FFD479');
  grad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#A85E00';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.04, r * 0.96, r * 0.84, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Forehead stripes
  ctx.fillStyle = '#C97006';
  for (const sx of [-r * 0.22, 0, r * 0.22]) {
    ctx.beginPath();
    ctx.roundRect(sx - r * 0.045, -r * 0.74, r * 0.09, r * 0.24, r * 0.04);
    ctx.fill();
  }

  drawEyesAndCheeks(ctx, r, ex, ey, mood, time, -0.02, 0.36);

  // Whiskers
  ctx.strokeStyle = '#7A4300';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * r * 0.52, r * 0.2);
    ctx.lineTo(side * r * 0.92, r * 0.14);
    ctx.moveTo(side * r * 0.52, r * 0.32);
    ctx.lineTo(side * r * 0.9, r * 0.36);
    ctx.stroke();
  }

  // Cute nose
  ctx.fillStyle = '#F472B6';
  ctx.beginPath();
  ctx.arc(0, r * 0.18, r * 0.095, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.strokeStyle = '#6B3800';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-r * 0.09, r * 0.3, r * 0.1, 0, Math.PI);
  ctx.arc(r * 0.09, r * 0.3, r * 0.1, 0, Math.PI);
  ctx.stroke();
}

function drawDino(
  ctx: CanvasRenderingContext2D,
  r: number,
  ex: number,
  ey: number,
  mood: AvatarMood,
  time: number
): void {
  // Cute dorsal crest spikes on top
  const spikes = [-r * 0.4, 0, r * 0.4];
  for (let i = 0; i < spikes.length; i++) {
    ctx.fillStyle = '#FF9F1C';
    ctx.strokeStyle = '#0D5E56';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(spikes[i], -r * (i === 1 ? 0.84 : 0.72), r * (i === 1 ? 0.22 : 0.17), Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Round Dino head
  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.05);
  grad.addColorStop(0, '#6CE5CE');
  grad.addColorStop(1, '#1AA89B');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#0D5E56';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.04, r * 0.96, r * 0.84, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lighter lower jaw patch
  ctx.fillStyle = '#C9F7E8';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.42, r * 0.62, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEyesAndCheeks(ctx, r, ex, ey, mood, time, -0.06, 0.36);

  // Cute nostrils
  ctx.fillStyle = '#0D5E56';
  ctx.beginPath();
  ctx.arc(-r * 0.12, r * 0.22, r * 0.055, 0, Math.PI * 2);
  ctx.arc(r * 0.12, r * 0.22, r * 0.055, 0, Math.PI * 2);
  ctx.fill();

  // Happy Dino grin
  ctx.strokeStyle = '#0D5E56';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'curious') {
    ctx.moveTo(-r * 0.18, r * 0.44);
    ctx.lineTo(r * 0.18, r * 0.44);
  } else {
    ctx.arc(0, r * 0.34, r * 0.24, 0.18, Math.PI - 0.18);
  }
  ctx.stroke();
}

function drawTinyCrown(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = '#FFD43B';
  ctx.strokeStyle = '#8F5E00';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-size, size * 0.5);
  ctx.lineTo(-size * 0.9, -size * 0.4);
  ctx.lineTo(-size * 0.35, size * 0.05);
  ctx.lineTo(0, -size * 0.65);
  ctx.lineTo(size * 0.35, size * 0.05);
  ctx.lineTo(size * 0.9, -size * 0.4);
  ctx.lineTo(size, size * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#EF3340';
  ctx.beginPath();
  ctx.arc(0, size * 0.2, size * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

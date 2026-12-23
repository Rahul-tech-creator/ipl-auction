import { useEffect, useRef } from 'react';

const TEAM_COLORS = {
  RCB: '#DC2626',
  CSK: '#F59E0B',
  MI: '#2563EB',
  KKR: '#D97706',
  SRH: '#EA580C',
  RR: '#EC4899',
  PBKS: '#EF4444',
  DC: '#0284C7',
  GT: '#0F766E',
  LSG: '#06B6D4'
};

const FIELDER_COORDS = {
  ATTACKING: [
    [-0.14, 0.24], [0.16, 0.24], [0.24, 0.3], [-0.34, 0.42], [0.36, 0.42],
    [-0.44, 0.56], [0.44, 0.56], [-0.26, 0.68], [0.28, 0.68]
  ],
  BALANCED: [
    [-0.36, 0.28], [0.36, 0.28], [-0.56, 0.44], [0.56, 0.44], [-0.62, 0.62],
    [0.62, 0.62], [-0.28, 0.72], [0.32, 0.72], [0.02, 0.16]
  ],
  DEATH_GUARD: [
    [-0.48, 0.2], [0.48, 0.2], [-0.72, 0.34], [0.72, 0.34], [-0.52, 0.54],
    [0.52, 0.54], [-0.34, 0.72], [0.34, 0.72], [0.0, 0.14]
  ],
  OFF_TRAP: [
    [0.2, 0.24], [0.42, 0.3], [0.62, 0.42], [0.74, 0.56], [0.54, 0.68],
    [0.32, 0.74], [-0.34, 0.48], [-0.46, 0.62], [0.12, 0.15]
  ],
  LEG_TRAP: [
    [-0.2, 0.24], [-0.42, 0.3], [-0.62, 0.42], [-0.74, 0.56], [-0.54, 0.68],
    [-0.32, 0.74], [0.34, 0.48], [0.46, 0.62], [-0.12, 0.15]
  ]
};

const LINE_MAP = { WIDE_OFF: -0.9, OFF: -0.45, MIDDLE: 0, LEG: 0.45, WIDE_LEG: 0.9 };
const LENGTH_MAP = { YORKER: 0.14, FULL: 0.34, GOOD_LENGTH: 0.58, SHORT: 0.82 };

function mapClientToPitch(normX, normY) {
  const lines = [
    { id: 'WIDE_OFF', v: -0.9 },
    { id: 'OFF', v: -0.45 },
    { id: 'MIDDLE', v: 0 },
    { id: 'LEG', v: 0.45 },
    { id: 'WIDE_LEG', v: 0.9 }
  ];
  let bestLine = lines[2];
  for (const l of lines) {
    if (Math.abs(normX - l.v) < Math.abs(normX - bestLine.v)) bestLine = l;
  }
  const lengths = [
    { id: 'YORKER', v: 0.14 },
    { id: 'FULL', v: 0.34 },
    { id: 'GOOD_LENGTH', v: 0.58 },
    { id: 'SHORT', v: 0.82 }
  ];
  let bestLen = lengths[2];
  for (const len of lengths) {
    if (Math.abs(normY - len.v) < Math.abs(normY - bestLen.v)) bestLen = len;
  }
  return { line: bestLine.id, length: bestLen.id };
}

function getSixDistance(ball) {
  if (!ball) return 92;
  const seed = String(ball.id || 'x').split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const bonus = ball.timing === 'PERFECT' ? 16 : ball.timing === 'GOOD' ? 6 : 0;
  return 78 + (seed % 20) + bonus;
}

export function BroadcastStadiumCanvas({
  battingCode = 'RCB',
  bowlingCode = 'CSK',
  fieldPreset = 'BALANCED',
  batterShift = 0,
  shotAngle = 90,
  footwork = 'FRONT',
  canBowlerPlacePitch = false,
  pitchLine = 'OFF',
  pitchLength = 'GOOD_LENGTH',
  onSelectPitchSpot,
  lastBall = null,
  replayKey = 0,
  isFreeHit = false
}) {
  const canvasRef = useRef(null);
  const animStateRef = useRef({
    ballActive: false,
    progress: 0,
    startedAt: 0,
    duration: 1950,
    ball: null
  });
  const pitchGeomRef = useRef({
    topY: 0,
    bottomY: 0,
    topHalfW: 0,
    bottomHalfW: 0,
    cx: 0
  });
  const draggingPitchRef = useRef(false);

  useEffect(() => {
    if (!lastBall?.id) return;
    animStateRef.current = {
      ballActive: true,
      progress: 0,
      startedAt: performance.now(),
      duration: 1950,
      ball: lastBall
    };
  }, [lastBall?.id, replayKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;

    const drawCharacter = (x, y, scale, jersey, role, pose = {}) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      const stride = pose.stride || 0;
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.lineTo(-5 - stride * 4, 0);
      ctx.moveTo(4, -14);
      ctx.lineTo(5 + stride * 4, 0);
      ctx.stroke();

      ctx.fillStyle = jersey;
      ctx.beginPath();
      ctx.roundRect(-8, -32, 16, 19, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#F5D0B5';
      ctx.beginPath();
      ctx.arc(0, -39, 6.2, 0, Math.PI * 2);
      ctx.fill();

      if (role === 'BAT') {
        ctx.fillStyle = jersey;
        ctx.beginPath();
        ctx.arc(0, -41, 6.6, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#18181B';
        ctx.fillRect(-5, -39, 10, 3);

        ctx.save();
        ctx.translate(8, -24);
        const swing = pose.swing || 0;
        ctx.rotate(-0.4 + swing * 2.15);
        ctx.fillStyle = '#D6A46F';
        ctx.strokeStyle = '#6B4423';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-2.5, 0, 5.5, 22, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#18181B';
        ctx.fillRect(-1.5, -8, 3, 9);
        ctx.restore();
      } else if (role === 'BOWL') {
        const armAngle = pose.armAngle || 0;
        ctx.save();
        ctx.translate(9, -29);
        ctx.rotate(armAngle);
        ctx.strokeStyle = jersey;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -16);
        ctx.stroke();
        ctx.restore();
      } else if (role === 'WK') {
        const dive = pose.dive || 0;
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(-9 + dive * 6, -24 - Math.abs(dive) * 4, 3.2, 0, Math.PI * 2);
        ctx.arc(9 + dive * 6, -24 - Math.abs(dive) * 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (role === 'UMPIRE') {
        ctx.fillStyle = '#F4F4F5';
        ctx.beginPath();
        ctx.roundRect(-8, -32, 16, 19, 4);
        ctx.fill();
        ctx.fillStyle = '#18181B';
        ctx.fillRect(-9, -45, 18, 3);
        ctx.fillRect(-6, -50, 12, 6);
        if (pose.signal === 'OUT') {
          ctx.strokeStyle = '#F5D0B5';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(8, -28);
          ctx.lineTo(10, -49);
          ctx.stroke();
        } else if (pose.signal === 'SIX') {
          ctx.strokeStyle = '#F5D0B5';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-8, -28); ctx.lineTo(-10, -49);
          ctx.moveTo(8, -28); ctx.lineTo(10, -49);
          ctx.stroke();
        } else if (pose.signal === 'FOUR' || pose.signal === 'WIDE') {
          ctx.strokeStyle = '#F5D0B5';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-8, -26); ctx.lineTo(-22, -26);
          ctx.moveTo(8, -26); ctx.lineTo(22, -26);
          ctx.stroke();
        } else if (pose.signal === 'NO_BALL') {
          ctx.strokeStyle = '#F5D0B5';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(8, -26); ctx.lineTo(24, -26);
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const drawStumps = (x, y, scale, shattered = false, t = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      const colors = ['#F59E0B', '#FDE68A', '#F59E0B'];
      [-7, 0, 7].forEach((sx, idx) => {
        ctx.save();
        if (shattered) {
          ctx.translate(sx + (idx - 1) * t * 18, -t * (12 + idx * 5));
          ctx.rotate((idx - 1) * t * 2.1);
        } else {
          ctx.translate(sx, 0);
        }
        ctx.fillStyle = shattered && idx === 1 ? '#EF4444' : colors[idx];
        ctx.fillRect(-1.8, -28, 3.6, 28);
        ctx.restore();
      });
      if (!shattered) {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-8, -30, 16, 2.5);
      } else {
        ctx.save();
        ctx.translate(-8 - t * 26, -32 - t * 28);
        ctx.rotate(-t * 4.5);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(0, 0, 8, 2.5);
        ctx.restore();
        ctx.save();
        ctx.translate(4 + t * 24, -32 - t * 22);
        ctx.rotate(t * 4.0);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(0, 0, 8, 2.5);
        ctx.restore();
      }
      ctx.restore();
    };

    const render = (now) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const anim = animStateRef.current;
      let p = 0;
      if (anim.ballActive) {
        p = Math.min(1, (now - anim.startedAt) / anim.duration);
        anim.progress = p;
        if (p >= 1) anim.ballActive = false;
      }

      const b = anim.ball;
      const horizonY = h * 0.25;
      const cx = w * 0.5;
      const topY = horizonY + (h - horizonY) * 0.08;
      const bottomY = h * 0.89;
      const topHalfW = Math.max(26, w * 0.048);
      const bottomHalfW = Math.max(76, w * 0.145);
      const creaseTopY = topY + (bottomY - topY) * 0.11;
      const creaseBotY = topY + (bottomY - topY) * 0.88;

      pitchGeomRef.current = { topY, bottomY, topHalfW, bottomHalfW, cx };

      let camShakeX = 0;
      let camShakeY = 0;
      let camPanX = 0;
      let camPanY = 0;
      let camZoom = 1;

      if (anim.ballActive && b) {
        if (b.isWicket && p > 0.48 && p < 0.72) {
          const intensity = (1 - (p - 0.48) / 0.24) * 5;
          camShakeX = Math.sin(now * 0.08) * intensity;
          camShakeY = Math.cos(now * 0.09) * intensity;
        }
        if (p > 0.54 && (b.outcome === 6 || b.outcome === 4 || (b.isWicket && b.dismissalType === 'CAUGHT'))) {
          const t = Math.sin(((p - 0.54) / 0.46) * Math.PI);
          const outAngle = ((b.angle ?? 90) * Math.PI) / 180;
          camPanX = -Math.cos(outAngle) * t * 24;
          camPanY = -Math.sin(outAngle) * t * 14;
          camZoom = 1 + t * (b.outcome === 6 ? 0.055 : 0.035);
        }
      }

      ctx.save();
      ctx.translate(cx + camPanX + camShakeX, h * 0.5 + camPanY + camShakeY);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-cx, -h * 0.5);

      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#09090B');
      skyGrad.addColorStop(0.65, '#18181B');
      skyGrad.addColorStop(1, '#2b1214');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-40, -40, w + 80, horizonY + 52);

      [w * 0.14, w * 0.86].forEach((lx) => {
        ctx.fillStyle = '#27272A';
        ctx.fillRect(lx - 3, horizonY - h * 0.19, 6, h * 0.19);
        const beam = ctx.createRadialGradient(lx, horizonY - h * 0.19, 4, lx, horizonY - h * 0.1, h * 0.3);
        beam.addColorStop(0, 'rgba(255,250,235,0.7)');
        beam.addColorStop(0.35, 'rgba(245,158,11,0.14)');
        beam.addColorStop(1, 'rgba(9,9,11,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.arc(lx, horizonY - h * 0.16, h * 0.3, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = '#141417';
      ctx.beginPath();
      ctx.moveTo(-40, horizonY);
      ctx.quadraticCurveTo(cx, horizonY - h * 0.08, w + 40, horizonY);
      ctx.lineTo(w + 40, horizonY + 26);
      ctx.lineTo(-40, horizonY + 26);
      ctx.fill();

      for (let i = 0; i < 72; i += 1) {
        const dotX = (i / 71) * w;
        const curve = Math.sin((i / 71) * Math.PI) * h * 0.04;
        ctx.fillStyle = i % 5 === 0 ? 'rgba(239,68,68,0.5)' : i % 7 === 0 ? 'rgba(245,158,11,0.5)' : 'rgba(255,255,255,0.2)';
        ctx.fillRect(dotX, horizonY - curve + (i % 3) * 4, 3, 2);
      }

      ctx.strokeStyle = 'rgba(220,38,38,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 2);
      ctx.quadraticCurveTo(cx, horizonY - h * 0.02, w, horizonY + 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245,158,11,0.6)';
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 12]);
      ctx.stroke();
      ctx.setLineDash([]);

      const grassGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      grassGrad.addColorStop(0, '#0f2b1b');
      grassGrad.addColorStop(0.45, '#133a24');
      grassGrad.addColorStop(1, '#0b2216');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(-40, horizonY, w + 80, h - horizonY + 40);

      for (let s = 0; s < 10; s += 1) {
        const y0 = horizonY + ((h - horizonY) * s) / 10;
        const sh = (h - horizonY) / 10;
        if (s % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.032)';
          ctx.fillRect(-40, y0, w + 80, sh);
        }
      }

      ctx.strokeStyle = 'rgba(245,158,11,0.48)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, horizonY + (h - horizonY) * 0.42, w * 0.56, (h - horizonY) * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(cx, horizonY + (h - horizonY) * 0.36, w * 0.33, (h - horizonY) * 0.25, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const pitchGrad = ctx.createLinearGradient(0, topY, 0, bottomY);
      pitchGrad.addColorStop(0, '#9e7a52');
      pitchGrad.addColorStop(0.5, '#c29b6c');
      pitchGrad.addColorStop(1, '#8c6b47');
      ctx.fillStyle = pitchGrad;
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, topY);
      ctx.lineTo(cx + topHalfW, topY);
      ctx.lineTo(cx + bottomHalfW, bottomY);
      ctx.lineTo(cx - bottomHalfW, bottomY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW * 1.18, creaseTopY);
      ctx.lineTo(cx + topHalfW * 1.18, creaseTopY);
      ctx.moveTo(cx - bottomHalfW * 1.08, creaseBotY);
      ctx.lineTo(cx + bottomHalfW * 1.08, creaseBotY);
      ctx.stroke();

      const batJersey = TEAM_COLORS[battingCode] || '#DC2626';
      const bowlJersey = TEAM_COLORS[bowlingCode] || '#F59E0B';
      const batterX = cx + batterShift * (topHalfW * 0.72);

      let targetX = null;
      let targetY = null;
      if (anim.ballActive && b && p > 0.52) {
        const outAngle = ((b.angle ?? 90) * Math.PI) / 180;
        const dist = (b.distance || 0.4) * Math.min(w, h) * 0.65;
        targetX = batterX + Math.cos(outAngle) * dist;
        targetY = Math.max(horizonY + 8, creaseTopY + Math.sin(outAngle) * dist * 0.48);
      }

      const rawFielders = FIELDER_COORDS[fieldPreset] || FIELDER_COORDS.BALANCED;
      let nearestIdx = -1;
      let nearestDist = Infinity;
      if (targetX !== null) {
        rawFielders.forEach(([fx, fy], i) => {
          const px = cx + fx * w * 0.44;
          const py = horizonY + fy * (h - horizonY) * 0.85;
          const d = Math.hypot(px - targetX, py - targetY);
          if (d < nearestDist) {
            nearestDist = d;
            nearestIdx = i;
          }
        });
      }

      rawFielders.forEach(([fx, fy], idx) => {
        let px = cx + fx * w * 0.44;
        let py = horizonY + fy * (h - horizonY) * 0.85;
        if (idx === nearestIdx && anim.ballActive && p > 0.56 && targetX !== null) {
          const chaseT = Math.min(1, (p - 0.56) / 0.42);
          px += (targetX - px) * chaseT * 0.45;
          py += (targetY - py) * chaseT * 0.45;
        }
        const fScale = 0.48 + fy * 0.42;
        drawCharacter(px, py, fScale, bowlJersey, 'FIELDER');
      });

      const normPitchX = LINE_MAP[pitchLine] ?? 0;
      const normPitchY = LENGTH_MAP[pitchLength] ?? 0.58;
      const markerY = topY + normPitchY * (bottomY - topY);
      const markerHalfW = topHalfW + normPitchY * (bottomHalfW - topHalfW);
      const markerX = cx + normPitchX * markerHalfW * 0.92;

      if (canBowlerPlacePitch) {
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.fillStyle = 'rgba(239,68,68,0.28)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(markerX, markerY, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(markerX, markerY, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const isBowled = Boolean(b?.isWicket && b?.dismissalType === 'BOWLED' && p > 0.48);
      const shatterT = isBowled ? Math.min(1, (p - 0.48) * 3) : 0;
      const wkDive = anim.ballActive && b?.dismissalType === 'CAUGHT BEHIND' && p > 0.48 ? Math.sin(((p - 0.48) / 0.52) * Math.PI) : 0;

      drawCharacter(cx + 2, topY - 8, 0.72, bowlJersey, 'WK', { dive: wkDive });
      drawStumps(cx, topY + 6, 0.82, isBowled, shatterT);

      const batSwing = anim.ballActive && p > 0.38 && p < 0.68 ? Math.sin(((p - 0.38) / 0.3) * Math.PI) : 0;
      const stride = footwork === 'FRONT' ? 0.9 : footwork === 'BACK' ? -0.7 : 0.2;
      drawCharacter(batterX - 10, creaseTopY + 12, 0.95, batJersey, 'BAT', { swing: batSwing, stride });

      const rad = (shotAngle * Math.PI) / 180;
      if (!anim.ballActive) {
        const aimLen = Math.min(w, h) * 0.14;
        ctx.strokeStyle = 'rgba(245,158,11,0.48)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(batterX, creaseTopY + 2);
        ctx.lineTo(batterX + Math.cos(rad) * aimLen, creaseTopY + 2 + Math.sin(rad) * aimLen * 0.55);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const nonStrikerX = cx - bottomHalfW * 0.75;
      drawCharacter(nonStrikerX, creaseBotY - 12, 1.08, batJersey, 'BAT', { stride: 0 });

      const runUpOffset = anim.ballActive && p < 0.2 ? (1 - p / 0.2) * 38 : 0;
      const armRot = anim.ballActive && p < 0.25 ? -Math.PI * 1.1 + (p / 0.25) * Math.PI * 1.4 : -0.4;
      drawCharacter(cx + 22, bottomY + runUpOffset - 6, 1.18, bowlJersey, 'BOWL', { armAngle: armRot });

      let umpireSignal = null;
      if (anim.ballActive && p > 0.72 && b) {
        if (b.isWicket) umpireSignal = 'OUT';
        else if (b.outcome === 6) umpireSignal = 'SIX';
        else if (b.outcome === 4) umpireSignal = 'FOUR';
        else if (b.extraType === 'NO_BALL') umpireSignal = 'NO_BALL';
        else if (b.isExtra) umpireSignal = 'WIDE';
      }
      drawCharacter(cx - 26, bottomY - 4, 1.15, '#FFFFFF', 'UMPIRE', { signal: umpireSignal });
      drawStumps(cx, bottomY + 12, 1.15, false, 0);

      if (anim.ballActive && b) {
        const bx = cx + (LINE_MAP[b.line] ?? 0) * (topHalfW + (LENGTH_MAP[b.length] ?? 0.58) * (bottomHalfW - topHalfW)) * 0.85;
        const by = topY + (LENGTH_MAP[b.length] ?? 0.58) * (bottomY - topY);

        let ballX = cx + 22;
        let ballY = bottomY - 38;
        let ballR = 6;
        let shadowY = bottomY - 10;

        if (p < 0.34) {
          const t = p / 0.34;
          ballX = cx + 22 + (bx - (cx + 22)) * t;
          ballY = (bottomY - 38) + (by - (bottomY - 38)) * t - Math.sin(t * Math.PI) * 28;
          shadowY = (bottomY - 8) + (by - (bottomY - 8)) * t;
          ballR = 6 - t * 2.5;
        } else if (p < 0.52) {
          const t = (p - 0.34) / 0.18;
          ballX = bx + (batterX - bx) * t;
          ballY = by + (creaseTopY - 8 - by) * t - Math.sin(t * Math.PI) * 14;
          shadowY = by + (creaseTopY + 4 - by) * t;
          ballR = 3.5;

          ctx.fillStyle = 'rgba(245,158,11,0.5)';
          ctx.beginPath();
          ctx.ellipse(bx, by, 7, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          if (p < 0.62 && !b.isExtra && !b.isWicket) {
            const sparkT = (p - 0.52) / 0.1;
            ctx.save();
            for (let i = 0; i < 6; i += 1) {
              const a = (i / 6) * Math.PI * 2;
              const sr = 6 + sparkT * 18;
              ctx.strokeStyle = `rgba(245,158,11,${1 - sparkT})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(batterX + Math.cos(a) * 3, creaseTopY - 6 + Math.sin(a) * 3);
              ctx.lineTo(batterX + Math.cos(a) * sr, creaseTopY - 6 + Math.sin(a) * sr);
              ctx.stroke();
            }
            ctx.restore();
          }

          const t = (p - 0.52) / 0.48;
          const outAngle = ((b.angle ?? 90) * Math.PI) / 180;
          const dist = (b.distance || 0.4) * Math.min(w, h) * 0.65;
          const tx = batterX + Math.cos(outAngle) * dist;
          const ty = Math.max(horizonY - 12, creaseTopY + Math.sin(outAngle) * dist * 0.48);
          const arcLift = b.outcome === 6 ? 125 : b.outcome === 4 ? 32 : b.isWicket ? 55 : 22;
          ballX = batterX + (tx - batterX) * t;
          ballY = (creaseTopY - 6) + (ty - (creaseTopY - 6)) * t - Math.sin(t * Math.PI) * arcLift;
          shadowY = (creaseTopY + 6) + (ty - (creaseTopY + 6)) * t;
          ballR = 3.6 + (b.outcome === 6 ? Math.sin(t * Math.PI) * 3 : 0);

          ctx.strokeStyle = b.outcome === 6 ? 'rgba(245,158,11,0.8)' : b.outcome === 4 ? 'rgba(239,68,68,0.8)' : 'rgba(255,255,255,0.45)';
          ctx.lineWidth = b.outcome === 6 ? 3.5 : 2;
          ctx.beginPath();
          ctx.moveTo(batterX, creaseTopY - 6);
          ctx.quadraticCurveTo(
            (batterX + ballX) / 2,
            Math.min(creaseTopY - 6, ballY) - arcLift * 0.25,
            ballX,
            ballY
          );
          ctx.stroke();

          if (t > 0.55 && (b.outcome === 6 || b.outcome === 4 || b.isWicket || b.isExtra)) {
            ctx.save();
            ctx.font = '900 32px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = b.isWicket ? '#EF4444' : '#F59E0B';
            ctx.shadowColor = 'rgba(0,0,0,0.85)';
            ctx.shadowBlur = 18;
            const txt = b.isWicket
              ? `${b.dismissalType || 'OUT'}!`
              : b.extraType === 'NO_BALL'
                ? 'NO BALL! FREE HIT'
                : b.isExtra
                  ? 'WIDE!'
                  : b.outcome === 6
                    ? `${getSixDistance(b)}m SIX!`
                    : 'FOUR!';
            ctx.fillText(txt, cx, horizonY + (h - horizonY) * 0.2);
            ctx.restore();
          }
        }

        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(ballX, shadowY, ballR * 1.1, ballR * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (isFreeHit) {
        ctx.save();
        ctx.fillStyle = 'rgba(245,158,11,0.92)';
        ctx.font = '900 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ FREE HIT ACTIVE ★', cx, horizonY + 18);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [battingCode, bowlingCode, fieldPreset, batterShift, shotAngle, footwork, canBowlerPlacePitch, pitchLine, pitchLength, isFreeHit]);

  const handlePointer = (e) => {
    if (!canBowlerPlacePitch || !onSelectPitchSpot) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const g = pitchGeomRef.current;
    if (py < g.topY - 12 || py > g.bottomY + 12) return;
    const normY = Math.max(0.05, Math.min(0.95, (py - g.topY) / (g.bottomY - g.topY)));
    const halfW = g.topHalfW + normY * (g.bottomHalfW - g.topHalfW);
    if (Math.abs(px - g.cx) > halfW * 1.25) return;
    const normX = Math.max(-1, Math.min(1, (px - g.cx) / halfW));
    const mapped = mapClientToPitch(normX, normY);
    onSelectPitchSpot(mapped.line, mapped.length);
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ touchAction: canBowlerPlacePitch ? 'none' : 'auto' }}
      onPointerDown={(e) => {
        if (!canBowlerPlacePitch) return;
        draggingPitchRef.current = true;
        handlePointer(e);
      }}
      onPointerMove={(e) => {
        if (!draggingPitchRef.current || !canBowlerPlacePitch) return;
        handlePointer(e);
      }}
      onPointerUp={() => {
        draggingPitchRef.current = false;
      }}
      onPointerCancel={() => {
        draggingPitchRef.current = false;
      }}
      className={`w-full h-full block ${canBowlerPlacePitch ? 'cursor-crosshair' : 'cursor-default'}`}
    />
  );
}

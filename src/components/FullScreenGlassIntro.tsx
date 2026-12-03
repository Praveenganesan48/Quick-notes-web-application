import React, { useCallback, useEffect, useRef, useState } from 'react';

interface FullScreenGlassIntroProps {
  onComplete: () => void;
}

interface Point {
  x: number;
  y: number;
}

interface TriangleShard {
  /** Local triangle vertices relative to centroid (0, 0) */
  points: [Point, Point, Point];
  /** Initial centroid position in viewport coordinates */
  homeX: number;
  homeY: number;
  /** Current position in viewport coordinates */
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vr: number;
  tilt: number;
  vtilt: number;
  /** Wave delay (seconds) from click impact outward */
  releaseDelay: number;
  life: number;
  maxLife: number;
  alpha: number;
  /** Precomputed facet lighting factor [0..1] for dark navy glass shading */
  shade: number;
  /** Precomputed edge highlight strength along top/left bevel */
  glintPhase: number;
  /** Fill colors computed once per triangle for fast 60fps rendering */
  fillColor: string;
  highlightColor: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function triangleCentroid(a: Point, b: Point, c: Point): Point {
  return {
    x: (a.x + b.x + c.x) / 3,
    y: (a.y + b.y + c.y) / 3,
  };
}

function triangleArea(a: Point, b: Point, c: Point): number {
  return Math.abs((a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)) * 0.5);
}

/**
 * Generates an edge-to-edge structured triangular mesh across the full viewport
 * with zero gaps, zero rectangles, and a balanced mix of small & medium triangles.
 */
function buildTriangularMesh(
  width: number,
  height: number
): [Point, Point, Point][] {
  const isMobile = width < 640;
  const targetCell = isMobile ? 92 : 132;

  const cols = clamp(Math.round(width / targetCell), 4, 15);
  const rows = clamp(Math.round(height / targetCell), 5, 11);

  const cellW = width / cols;
  const cellH = height / rows;

  // Build jittered vertex grid; boundary vertices slide only along viewport edges
  // and corner vertices remain pinned so coverage is 100% edge-to-edge.
  const grid: Point[][] = [];
  for (let r = 0; r <= rows; r++) {
    const rowPts: Point[] = [];
    for (let c = 0; c <= cols; c++) {
      const baseX = c * cellW;
      const baseY = r * cellH;
      const onLeft = c === 0;
      const onRight = c === cols;
      const onTop = r === 0;
      const onBottom = r === rows;

      const jitterX =
        onLeft || onRight ? 0 : randRange(-cellW * 0.27, cellW * 0.27);
      const jitterY =
        onTop || onBottom ? 0 : randRange(-cellH * 0.27, cellH * 0.27);

      rowPts.push({
        x: clamp(baseX + jitterX, 0, width),
        y: clamp(baseY + jitterY, 0, height),
      });
    }
    grid.push(rowPts);
  }

  // Split every grid cell into two sharp triangles along the shorter diagonal
  // (or alternating geometrically) to prevent elongated slivers.
  const baseTriangles: [Point, Point, Point][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tl = grid[r][c];
      const tr = grid[r][c + 1];
      const br = grid[r + 1][c + 1];
      const bl = grid[r + 1][c];

      const diagA = Math.hypot(br.x - tl.x, br.y - tl.y);
      const diagB = Math.hypot(bl.x - tr.x, bl.y - tr.y);

      // Prefer better-proportioned diagonal, with subtle checkerboard variation when balanced
      const useTLtoBR =
        Math.abs(diagA - diagB) > cellW * 0.14
          ? diagA <= diagB
          : (r + c) % 2 === 0;

      if (useTLtoBR) {
        baseTriangles.push([tl, tr, br]);
        baseTriangles.push([tl, br, bl]);
      } else {
        baseTriangles.push([tl, tr, bl]);
        baseTriangles.push([tr, br, bl]);
      }
    }
  }

  // Selectively subdivide ~36% of medium triangles into 3 smaller sharp triangles
  // around an interior point M. Because outer edges stay untouched, neighboring
  // triangles stay 100% connected with zero T-junction gaps.
  const allTriangles: [Point, Point, Point][] = [];
  const minSubdivideArea = (cellW * cellH) * 0.24;

  for (const [a, b, c] of baseTriangles) {
    const area = triangleArea(a, b, c);
    const center = triangleCentroid(a, b, c);
    const nx = center.x / width;
    const ny = center.y / height;

    // Slightly denser small-triangle clusters along a diagonal architectural sweep
    const diagAffinity = 1 - Math.min(1, Math.abs(nx - ny * 0.9 - 0.05) * 1.4);
    const splitChance = 0.26 + diagAffinity * 0.24;

    if (area > minSubdivideArea && Math.random() < splitChance) {
      // Slightly jittered interior vertex using barycentric weights bounded away from edges
      const w1 = randRange(0.24, 0.44);
      const w2 = randRange(0.24, 0.44);
      const w3 = 1 - w1 - w2;

      if (w3 >= 0.2) {
        const m: Point = {
          x: a.x * w1 + b.x * w2 + c.x * w3,
          y: a.y * w1 + b.y * w2 + c.y * w3,
        };
        allTriangles.push([a, b, m]);
        allTriangles.push([b, c, m]);
        allTriangles.push([c, a, m]);
        continue;
      }
    }

    allTriangles.push([a, b, c]);
  }

  return allTriangles;
}

/**
 * Computes dark navy faceted glass palette consistent with Quick Note's #243653 navy.
 */
function computeFacetColors(
  a: Point,
  b: Point,
  c: Point,
  width: number,
  height: number
): { shade: number; fillColor: string; highlightColor: string } {
  const center = triangleCentroid(a, b, c);
  const nx = center.x / Math.max(1, width);
  const ny = center.y / Math.max(1, height);

  // Subtle directional top-left studio illumination + per-facet normal tilt
  const edgeVecX = b.x - a.x;
  const edgeVecY = b.y - a.y;
  const angleBias = Math.cos(Math.atan2(edgeVecY, edgeVecX) - Math.PI * 0.25);

  const sweep = 1 - (nx * 0.45 + ny * 0.55);
  const jitter = randRange(-0.14, 0.14);
  const shade = clamp(0.32 + sweep * 0.36 + angleBias * 0.18 + jitter, 0.06, 0.96);

  // Deep smoked navy palette anchored around #121E32 .. #243653 .. #31496E
  const r = Math.round(17 + shade * 30);
  const g = Math.round(28 + shade * 42);
  const bCh = Math.round(48 + shade * 58);

  // Semi-opaque dark navy tint (~0.88–0.94) so underlying site is faintly veiled, not exposed
  const baseAlpha = (0.87 + (1 - shade) * 0.07).toFixed(3);
  const fillColor = `rgba(${r}, ${g}, ${bCh}, ${baseAlpha})`;

  // Subtle brighter navy-silver specular glint along illuminated facets
  const hlAlpha = (0.06 + shade * 0.14).toFixed(3);
  const highlightColor = `rgba(214, 229, 248, ${hlAlpha})`;

  return { shade, fillColor, highlightColor };
}

function createIdleShards(width: number, height: number): TriangleShard[] {
  const mesh = buildTriangularMesh(width, height);

  return mesh.map(([a, b, c]) => {
    const center = triangleCentroid(a, b, c);
    const localPoints: [Point, Point, Point] = [
      { x: a.x - center.x, y: a.y - center.y },
      { x: b.x - center.x, y: b.y - center.y },
      { x: c.x - center.x, y: c.y - center.y },
    ];
    const { shade, fillColor, highlightColor } = computeFacetColors(
      a,
      b,
      c,
      width,
      height
    );

    return {
      points: localPoints,
      homeX: center.x,
      homeY: center.y,
      x: center.x,
      y: center.y,
      vx: 0,
      vy: 0,
      rotation: 0,
      vr: 0,
      tilt: 0,
      vtilt: 0,
      releaseDelay: 0,
      life: 0,
      maxLife: 1.15,
      alpha: 1,
      shade,
      glintPhase: randRange(0, Math.PI * 2),
      fillColor,
      highlightColor,
    };
  });
}

function assignShatterPhysics(
  shards: TriangleShard[],
  impactX: number,
  impactY: number,
  width: number,
  height: number
) {
  const maxDist = Math.hypot(width, height);
  const speedScale = width < 640 ? 0.72 : 1.0;

  for (const s of shards) {
    const dx = s.homeX - impactX;
    const dy = s.homeY - impactY;
    const dist = Math.max(10, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;

    const normDist = clamp(dist / (maxDist * 0.85), 0, 1);
    const proximity = 1 - normDist;

    // Fast radial wave from exact click point (0ms near impact -> ~75ms at far corners)
    s.releaseDelay = normDist * 0.075;

    const radialSpeed = (randRange(130, 320) + proximity * 280) * speedScale;
    s.vx = ux * radialSpeed + randRange(-60, 60);
    s.vy = uy * radialSpeed + randRange(-190, 20);
    s.vr = randRange(-4.4, 4.4) * (0.6 + proximity * 0.6);
    s.tilt = randRange(0, 0.35);
    s.vtilt = randRange(-4.6, 4.6);
    s.life = 0;
    s.maxLife = randRange(0.95, 1.28);
    s.alpha = 1;
  }
}

function drawTriangleFacet(
  ctx: CanvasRenderingContext2D,
  shard: TriangleShard,
  seamsBrighten: number,
  isFlying: boolean
) {
  const [p0, p1, p2] = shard.points;

  ctx.save();
  ctx.globalAlpha = shard.alpha;
  ctx.translate(shard.x, shard.y);

  if (isFlying) {
    ctx.rotate(shard.rotation);
    const scaleY = 0.28 + 0.72 * Math.abs(Math.cos(shard.tilt));
    ctx.scale(1, scaleY);
  }

  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.closePath();

  // Solid deep navy glass facet fill
  ctx.fillStyle = shard.fillColor;
  ctx.fill();

  // Subtle sheen or tumbling glint overlay
  if (isFlying) {
    const glint = Math.pow(
      Math.max(0, Math.cos(shard.tilt + shard.rotation * 0.7 + shard.glintPhase)),
      3
    );
    if (glint > 0.12) {
      ctx.fillStyle = `rgba(226, 238, 252, ${(0.26 * glint).toFixed(3)})`;
      ctx.fill();
    }
  } else {
    ctx.fillStyle = shard.highlightColor;
    ctx.fill();
  }

  // Dark outer edge shadow for glass thickness depth
  ctx.strokeStyle = 'rgba(7, 13, 24, 0.52)';
  ctx.lineWidth = 1.6;
  ctx.miterLimit = 2;
  ctx.lineJoin = 'miter';
  ctx.stroke();

  // Crisp thin bright silver-white fracture line
  const seamAlpha = clamp(0.76 + seamsBrighten * 0.22, 0.76, 0.98);
  ctx.strokeStyle = `rgba(236, 243, 252, ${seamAlpha.toFixed(3)})`;
  ctx.lineWidth = isFlying ? 1.05 : 0.95;
  ctx.stroke();

  // Subtle inner specular highlight along one edge (p0 -> p1)
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.24 + shard.shade * 0.22).toFixed(3)})`;
  ctx.lineWidth = 0.65;
  ctx.stroke();

  ctx.restore();
}

function drawSheetReflectionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  ctx.save();
  // Diagonal soft specular sheen across the whole dark navy glass sheet
  const sheen = ctx.createLinearGradient(0, 0, width * 0.85, height);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.09)');
  sheen.addColorStop(0.28, 'rgba(220, 234, 250, 0.03)');
  sheen.addColorStop(0.52, 'rgba(255, 255, 255, 0.07)');
  sheen.addColorStop(0.75, 'rgba(15, 25, 44, 0.08)');
  sheen.addColorStop(1, 'rgba(8, 15, 28, 0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export const FullScreenGlassIntro: React.FC<FullScreenGlassIntroProps> = ({
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'idle' | 'breaking' | 'reduced-fading'>('idle');
  const triggeredRef = useRef(false);
  const shardsRef = useRef<TriangleShard[]>([]);
  const sizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const rafIdRef = useRef<number | null>(null);
  const reducedTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (reducedTimerRef.current !== null) {
        window.clearTimeout(reducedTimerRef.current);
        reducedTimerRef.current = null;
      }
    };
  }, []);

  const renderIdleMesh = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    sizeRef.current = { width: w, height: h };
    const shards = createIdleShards(w, h);
    shardsRef.current = shards;

    ctx.clearRect(0, 0, w, h);
    for (const s of shards) {
      drawTriangleFacet(ctx, s, 0, false);
    }
    drawSheetReflectionOverlay(ctx, w, h);
  }, []);

  useEffect(() => {
    if (phase !== 'idle') return;
    renderIdleMesh();
    window.addEventListener('resize', renderIdleMesh);
    return () => window.removeEventListener('resize', renderIdleMesh);
  }, [phase, renderIdleMesh]);

  const startBreakAnimation = useCallback((impactX: number, impactY: number) => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setPhase('reduced-fading');
      reducedTimerRef.current = window.setTimeout(() => {
        reducedTimerRef.current = null;
        onCompleteRef.current();
      }, 220);
      return;
    }

    setPhase('breaking');

    const canvas = canvasRef.current;
    if (!canvas) {
      onCompleteRef.current();
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onCompleteRef.current();
      return;
    }

    const w = sizeRef.current.width || window.innerWidth;
    const h = sizeRef.current.height || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (shardsRef.current.length === 0) {
      shardsRef.current = createIdleShards(w, h);
    }

    const shards = shardsRef.current;
    assignShatterPhysics(shards, impactX, impactY, w, h);

    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const crackSnapSec = 0.085;
    const gravity = 1140;
    let startTime: number | null = null;
    let lastTime: number | null = null;

    const animate = (ts: number) => {
      if (startTime === null) startTime = ts;
      if (lastTime === null) lastTime = ts;

      const elapsed = (ts - startTime) / 1000;
      const dt = Math.min((ts - lastTime) / 1000, 0.05);
      lastTime = ts;

      ctx.clearRect(0, 0, w, h);

      if (elapsed < crackSnapSec) {
        const p = elapsed / crackSnapSec;
        const joltX = Math.sin(p * Math.PI * 4) * (1 - p) * 2.2;
        const joltY = Math.cos(p * Math.PI * 3) * (1 - p) * 1.8;

        ctx.save();
        ctx.translate(joltX, joltY);
        for (const s of shards) {
          drawTriangleFacet(ctx, s, p, false);
        }
        drawSheetReflectionOverlay(ctx, w, h);

        // Crisp radial silver-white impact pulse at click point
        const flashOpacity = (1 - p) * 0.55;
        const flashRadius = 24 + p * Math.max(w, h) * 0.2;
        const flash = ctx.createRadialGradient(
          impactX,
          impactY,
          0,
          impactX,
          impactY,
          flashRadius
        );
        flash.addColorStop(0, `rgba(255, 255, 255, ${flashOpacity})`);
        flash.addColorStop(0.45, `rgba(214, 229, 248, ${flashOpacity * 0.45})`);
        flash.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(impactX, impactY, flashRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const flightElapsed = elapsed - crackSnapSec;
        let aliveCount = 0;

        for (const s of shards) {
          if (flightElapsed < s.releaseDelay) {
            aliveCount++;
            drawTriangleFacet(ctx, s, 0.85, false);
            continue;
          }

          s.life += dt;
          if (s.life >= s.maxLife) continue;

          const drag = Math.pow(0.985, dt * 60);
          s.vx *= drag;
          s.vy = s.vy * drag + gravity * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.rotation += s.vr * dt;
          s.tilt += s.vtilt * dt;

          const lifeRatio = s.life / s.maxLife;
          s.alpha =
            lifeRatio < 0.58 ? 1 : clamp(1 - (lifeRatio - 0.58) / 0.42, 0, 1);

          if (s.alpha <= 0.01 || s.y > h + 260) continue;

          aliveCount++;
          drawTriangleFacet(ctx, s, 0.4, true);
        }

        if (aliveCount === 0) {
          ctx.clearRect(0, 0, w, h);
          rafIdRef.current = null;
          onCompleteRef.current();
          return;
        }
      }

      rafIdRef.current = window.requestAnimationFrame(animate);
    };

    rafIdRef.current = window.requestAnimationFrame(animate);
  }, []);

  useEffect(() => {
    if (phase !== 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startBreakAnimation(window.innerWidth / 2, window.innerHeight / 2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, startBreakAnimation]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'idle') return;
    const x = e.clientX || window.innerWidth / 2;
    const y = e.clientY || window.innerHeight / 2;
    startBreakAnimation(x, y);
  };

  return (
    <div
      onClick={handleClick}
      role={phase === 'idle' ? 'button' : undefined}
      tabIndex={phase === 'idle' ? 0 : -1}
      aria-label={
        phase === 'idle'
          ? 'Dark navy glass overlay covering Quick Note. Click anywhere to shatter and enter.'
          : undefined
      }
      className={`fixed inset-0 z-[80] select-none transition-opacity duration-200 ${
        phase === 'idle' ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'
      } ${phase === 'reduced-fading' ? 'opacity-0' : 'opacity-100'}`}
      style={{
        backdropFilter: phase === 'idle' ? 'blur(2.5px)' : 'none',
        WebkitBackdropFilter: phase === 'idle' ? 'blur(2.5px)' : 'none',
      }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {phase === 'idle' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-8 flex justify-center px-4">
          <div className="px-4 py-2 rounded-md border border-[#FFFDF8]/25 bg-[#131E31]/85 text-[#FFFDF8] text-xs sm:text-sm font-medium tracking-wide shadow-md">
            Click anywhere to break the glass and open Quick Note
          </div>
        </div>
      )}
    </div>
  );
};

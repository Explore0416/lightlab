/* =========================================================
   纯物理 / 几何计算
   所有数值都由公式实时求出，没有任何预设动画轨迹。
   ========================================================= */

export const TAU = Math.PI * 2;
export const DEG = 180 / Math.PI;
export const RAD = Math.PI / 180;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a || 1e-9), 0, 1);
  return t * t * (3 - 2 * t);
};

export const len = (x, y) => Math.hypot(x, y);
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
export const neg = (a) => ({ x: -a.x, y: -a.y });
export function norm(a) {
  const l = Math.hypot(a.x, a.y) || 1;
  return { x: a.x / l, y: a.y / l };
}
export function angleOf(a) { return Math.atan2(a.y, a.x); }
export function angleBetween(a, b) {
  return Math.acos(clamp(dot(norm(a), norm(b)), -1, 1));
}
export function angleDegBetween(a, b) { return angleBetween(a, b) * DEG; }

/** 关于过 linePoint、法线为 normal 的直线作镜像 */
export function reflectPoint(p, linePoint, normal) {
  const s = dot(sub(p, linePoint), normal);
  return { x: p.x - 2 * s * normal.x, y: p.y - 2 * s * normal.y };
}

/** 关于法线 n 反射方向（n 为单位向量） */
export function reflectDir(d, n) {
  const s = 2 * dot(d, n);
  return { x: d.x - s * n.x, y: d.y - s * n.y };
}

/**
 * 斯涅尔定律（法线朝向入射侧，即 dot(n, d) < 0）
 * 返回 { tir, dir }
 */
export function refractAgainst(d, n, n1, n2) {
  const dn = norm(d);
  let nn = norm(n);
  if (dot(nn, dn) > 0) nn = neg(nn);
  const cosi = clamp(-dot(dn, nn), -1, 1);
  const eta = n1 / n2;
  const k = 1 - eta * eta * (1 - cosi * cosi);
  if (k < 0) {
    return { tir: true, dir: reflectDir(dn, nn), cosi, cost: 0 };
  }
  const cost = Math.sqrt(k);
  return {
    tir: false,
    cosi,
    cost,
    dir: {
      x: eta * dn.x + (eta * cosi - cost) * nn.x,
      y: eta * dn.y + (eta * cosi - cost) * nn.y,
    },
  };
}

/**
 * 斯涅尔定律（法线从介质 1 指向介质 2，与入射方向同向，dot(n, d) > 0）
 * 返回 { tir, dir, cosi, cost }
 */
export function refractInto(d, n, n1, n2) {
  const dn = norm(d);
  let nn = norm(n);
  if (dot(nn, dn) < 0) nn = neg(nn);
  const cosi = clamp(dot(dn, nn), -1, 1);
  const eta = n1 / n2;
  const k = 1 - eta * eta * (1 - cosi * cosi);
  if (k < 0) {
    return { tir: true, dir: reflectDir(dn, nn), cosi, cost: 0 };
  }
  const cost = Math.sqrt(k);
  return {
    tir: false,
    cosi,
    cost,
    dir: {
      x: eta * dn.x + (cost - eta * cosi) * nn.x,
      y: eta * dn.y + (cost - eta * cosi) * nn.y,
    },
  };
}

/** 临界角（从 n1 射向 n2），无全反射时返回 null */
export function criticalAngle(n1, n2) {
  if (n1 <= n2) return null;
  return Math.asin(clamp(n2 / n1, -1, 1));
}

/**
 * 薄透镜成像：1/f = 1/u + 1/v（u、f > 0）
 * v > 0 为实像（透镜另一侧），v < 0 为虚像（与物同侧）
 * m = -v/u，负值为倒立
 */
export function thinLens(u, f) {
  if (Math.abs(u - f) < 1e-6) return { v: Infinity, m: -Infinity, kind: 'none' };
  const v = (u * f) / (u - f);
  const m = -v / u;
  return { v, m, kind: v > 0 ? 'real' : 'virtual' };
}

/** 小孔成像：像高 = 物高 × v/u；每点的弥散斑直径 = 孔径 × (1 + v/u) */
export function pinholeImage({ height, u, v, hole }) {
  const mag = v / u;
  return {
    mag,
    imageHeight: height * mag,
    blurDiameter: hole * (1 + mag),
  };
}

/**
 * 面光源 + 遮挡物的本影 / 半影半宽（屏幕上的 y 方向半宽）
 * 光源半宽 r（x = sourceX），遮挡物半宽 h（x = occluderX），光屏 x = screenX
 */
export function shadowMetrics({ sourceX, occluderX, screenX, sourceHalf, occluderHalf }) {
  const alpha = (occluderX - sourceX) / (screenX - sourceX);
  const spread = (1 - alpha) * sourceHalf;
  const umbraRaw = (occluderHalf - spread) / alpha;
  const penumbraHalf = (occluderHalf + spread) / alpha;
  const umbraHalf = Math.max(0, umbraRaw);
  return {
    alpha,
    umbraHalf,
    penumbraHalf,
    hasUmbra: umbraRaw > 0,
    umbraWidth: umbraHalf * 2,
    penumbraWidth: Math.max(0, penumbraHalf - umbraHalf) * 2,
  };
}

/** 柯西色散公式 n(λ) = A + B / λ²，λ 单位 nm */
export function cauchyN(lambdaNm, A, B) {
  return A + B / (lambdaNm * lambdaNm);
}

export const GLASS = {
  F2: { key: 'F2', name: '火石玻璃 F2', A: 1.5942, B: 8910 },
  BK7: { key: 'BK7', name: '冕牌玻璃 BK7', A: 1.5046, B: 4200 },
};

/** 可见光采样（波长 nm + 显示颜色，颜色为教科书式七色示意） */
export const SPECTRUM = [
  { nm: 660, name: '红', color: '#ff4d57' },
  { nm: 620, name: '橙', color: '#ff9838' },
  { nm: 585, name: '黄', color: '#ffd84d' },
  { nm: 550, name: '绿', color: '#63f57a' },
  { nm: 505, name: '青', color: '#4fe6ff' },
  { nm: 470, name: '蓝', color: '#4f7dff' },
  { nm: 435, name: '紫', color: '#a86bff' },
];

/** 点是否在多边形内（射线法） */
export function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    const hit = (a.y > p.y) !== (b.y > p.y) &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / ((b.y - a.y) || 1e-12) + a.x;
    if (hit) inside = !inside;
  }
  return inside;
}

/**
 * 射线与多边形最近的交点（t > minT）
 * 返回 { t, point, normal, edge }
 */
export function rayPolygonHit(origin, dir, poly, minT = 0.15) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const e = sub(b, a);
    const det = cross(e, dir);
    if (Math.abs(det) < 1e-9) continue;
    const q = sub(a, origin);
    const t = cross(e, q) / det;
    const s = cross(dir, q) / det;
    if (t > minT && s >= -1e-6 && s <= 1 + 1e-6) {
      if (!best || t < best.t) {
        const normal = norm({ x: e.y, y: -e.x });
        best = { t, point: add(origin, mul(dir, t)), normal, edge: i };
      }
    }
  }
  return best;
}

/**
 * 光线穿过凸多边形（棱镜）的折射 / 全反射追踪。
 * 返回 { points, didExit, exitDir }
 */
export function traceThroughPolygon(origin, dir, poly, nGlass, { maxBounces = 8 } = {}) {
  const points = [{ x: origin.x, y: origin.y }];
  let p = { x: origin.x, y: origin.y };
  let d = norm(dir);
  let inside = pointInPolygon(p, poly);
  let didExit = false;
  let exitDir = null;

  for (let b = 0; b < maxBounces; b++) {
    const hit = rayPolygonHit(p, d, poly, 0.12);
    if (!hit) {
      points.push(add(p, mul(d, 4000)));
      break;
    }
    points.push({ x: hit.point.x, y: hit.point.y });

    let n = hit.normal;
    if (dot(n, d) > 0) n = neg(n);

    const n1 = inside ? nGlass : 1;
    const n2 = inside ? 1 : nGlass;
    const res = refractAgainst(d, n, n1, n2);

    if (res.tir) {
      // 全反射：留在介质内部，方向关于法线翻转
      d = reflectDir(d, n);
      p = add(hit.point, mul(d, 0.05));
      continue;
    }

    d = res.dir;
    p = add(hit.point, mul(d, 0.05));
    if (inside) {
      inside = false;
      didExit = true;
      exitDir = d;
      break;
    }
    inside = true;
  }

  return { points, didExit, exitDir };
}

/** 射线与竖直直线 x = lineX 的交点（t > 0），无交点返回 null */
export function rayLineX(origin, dir, lineX) {
  if (Math.abs(dir.x) < 1e-9) return null;
  const t = (lineX - origin.x) / dir.x;
  if (t <= 0) return null;
  return { t, point: { x: lineX, y: origin.y + dir.y * t } };
}

/** 射线延伸到画布边界（返回终点） */
export function rayToBounds(origin, dir, w, h, pad = 40) {
  let bestT = Infinity;
  if (Math.abs(dir.x) > 1e-9) {
    for (const x of [-pad, w + pad]) {
      const t = (x - origin.x) / dir.x;
      if (t > 0 && t < bestT) {
        const y = origin.y + dir.y * t;
        if (y >= -pad && y <= h + pad) bestT = t;
      }
    }
  }
  if (Math.abs(dir.y) > 1e-9) {
    for (const y of [-pad, h + pad]) {
      const t = (y - origin.y) / dir.y;
      if (t > 0 && t < bestT) {
        const x = origin.x + dir.x * t;
        if (x >= -pad && x <= w + pad) bestT = t;
      }
    }
  }
  if (!isFinite(bestT)) bestT = 2000;
  return { x: origin.x + dir.x * bestT, y: origin.y + dir.y * bestT };
}

/** 角度（弧度）归一化到 [0, 2π) */
export function normAngle(a) {
  let x = a % TAU;
  if (x < 0) x += TAU;
  return x;
}

/** 求两条直线交点（点向式），平行返回 null */
export function lineIntersect(p1, d1, p2, d2) {
  const det = cross(d1, d2);
  if (Math.abs(det) < 1e-9) return null;
  const t = cross(sub(p2, p1), d2) / det;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
}

import { AnimatePresence, motion } from "framer-motion";
import type React from "react";
import {
	type CSSProperties,
	memo,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { DriftWallTile } from "@/components/GlassEffects";

/* ==========================================================================
   DRIFT WALL — floating contender orbs + measured header / dock slots
   --------------------------------------------------------------------------
   Unpicked names float (and chase the little mouse) in the space between the
   header and the dock. Picked names are parked behind the dock and rendered
   by the dock itself as a clean, non-overlapping grid, so crowded states can
   never pile up. In "stage" mode (duel / results) the dock fills the screen
   and the leftover orbs drift ambiently behind the frosted stage.
   ========================================================================== */

export interface DriftWallItem {
	id: string;
	title: string;
	subtitle?: string;
	selected?: boolean;
	locked?: boolean;
}

type DriftWallMode = "dock" | "stage";

interface DriftWallProps {
	items: DriftWallItem[];
	header?: React.ReactNode;
	dock?: React.ReactNode;
	mode?: DriftWallMode;
	pulseKey?: number | string;
	speed?: number;
	gap?: number;
	pauseOnHover?: boolean;
	className?: string;
	onItemClick?: (item: DriftWallItem) => void;
	onItemsBatchSelect?: (items: DriftWallItem[]) => void;
}

interface BodyState {
	x: number;
	y: number;
	vx: number;
	vy: number;
	phase: number;
	homeX: number;
	homeY: number;
	wasSelected: boolean;
	/** Just released from the dock and still rising out from behind it. */
	rising?: boolean;
}

interface SlotRect {
	top: number;
	left: number;
	width: number;
	height: number;
}

interface MarqueeBoxState {
	left: number;
	top: number;
	width: number;
	height: number;
	targetedCount: number;
}

const SLOT_ATTR = "data-dock-footer";
/** Phone wall: smallest orb diameter, orb count bounds, and the share of the wall orbs may cover. */
const MOBILE_ORB_MIN = 72;
const MOBILE_WALL_MIN = 12;
const MOBILE_WALL_MAX = 28;
const MOBILE_WALL_FILL = 0.5;

const isInSlot = (target: EventTarget | null) =>
	Boolean((target as HTMLElement | null)?.closest?.(`[${SLOT_ATTR}='true']`));

export const DriftWall = memo(function DriftWall({
	items,
	header,
	dock,
	mode = "dock",
	pulseKey,
	speed = 22,
	gap = 14,
	pauseOnHover = true,
	className = "",
	onItemClick,
	onItemsBatchSelect,
}: DriftWallProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const headerRef = useRef<HTMLDivElement>(null);
	const dockRef = useRef<HTMLDivElement>(null);
	const nodeRefs = useRef<(HTMLDivElement | null)[]>([]);
	const rafRef = useRef<number | null>(null);
	const lastTsRef = useRef<number | null>(null);
	const mouseCursorRef = useRef<HTMLDivElement>(null);
	const mouseTailPathRef = useRef<SVGPathElement>(null);
	const hoveredIndexRef = useRef<number>(-1);
	const activeTileElRef = useRef<HTMLElement | null>(null);

	const pointerRef = useRef({
		x: 0,
		y: 0,
		prevX: 0,
		prevY: 0,
		angleDeg: -45,
		tailPhase: 0,
		active: false,
		inSlot: false,
		pressing: false,
	});

	const dragRef = useRef({
		active: false,
		isMarquee: false,
		pointerId: null as number | null,
		startX: 0,
		startY: 0,
		suppressClickUntil: 0,
	});
	const targetedIndicesRef = useRef<Set<number>>(new Set());
	const [marqueeBox, setMarqueeBox] = useState<MarqueeBoxState | null>(null);

	const [dims, setDims] = useState({ w: 1280, h: 760 });
	const [headerH, setHeaderH] = useState(88);
	const [dockRect, setDockRect] = useState<SlotRect | null>(null);
	const [reduced, setReduced] = useState(false);

	useEffect(() => {
		if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
			return;
		}
		const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
		setReduced(mq.matches);
		const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
		mq.addEventListener?.("change", onChange);
		return () => mq.removeEventListener?.("change", onChange);
	}, []);

	const measureSlots = useCallback(() => {
		const headerEl = headerRef.current;
		const dockEl = dockRef.current;
		if (headerEl) {
			const next = Math.round(headerEl.offsetTop + headerEl.offsetHeight);
			setHeaderH((prev) => (prev === next ? prev : next));
		}
		if (dockEl) {
			const next = {
				top: Math.round(dockEl.offsetTop),
				left: Math.round(dockEl.offsetLeft),
				width: Math.round(dockEl.offsetWidth),
				height: Math.round(dockEl.offsetHeight),
			};
			setDockRect((prev) =>
				prev &&
				prev.top === next.top &&
				prev.left === next.left &&
				prev.width === next.width &&
				prev.height === next.height
					? prev
					: next,
			);
		} else {
			setDockRect(null);
		}
	}, []);

	useLayoutEffect(() => {
		const container = containerRef.current;
		if (!container || typeof ResizeObserver === "undefined") {
			return;
		}
		const rect = container.getBoundingClientRect();
		if (rect.width > 0 && rect.height > 0) {
			setDims({ w: Math.round(rect.width), h: Math.round(rect.height) });
		}
		const ro = new ResizeObserver((entries) => {
			for (const entry of entries) {
				if (entry.target === container && entry.contentRect) {
					const nextW = Math.round(entry.contentRect.width) || 1280;
					const nextH = Math.round(entry.contentRect.height) || 760;
					setDims((prev) => (prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }));
				}
			}
			measureSlots();
		});
		ro.observe(container);
		if (headerRef.current) {
			ro.observe(headerRef.current);
		}
		if (dockRef.current) {
			ro.observe(dockRef.current);
		}
		measureSlots();
		return () => ro.disconnect();
	}, [measureSlots]);

	// Re-measure whenever the layout inputs change (mode switch, viewport resize).
	useLayoutEffect(() => {
		void dims.w;
		void dims.h;
		void mode;
		measureSlots();
	}, [dims.w, dims.h, mode, measureSlots]);

	const isMobile = dims.w > 0 && dims.w < 640;
	const bottomMargin = isMobile ? 8 : 16;

	// Strictly de-duplicate by name; phones thin the wall further below.
	const dedupedEntries = useMemo(() => {
		const seen = new Set<string>();
		const result: DriftWallItem[] = [];
		for (const item of items) {
			if (!item) {
				continue;
			}
			const key = String(item.title || item.id)
				.trim()
				.toLowerCase();
			if (seen.has(key)) {
				continue;
			}
			seen.add(key);
			result.push(item);
		}
		return result;
	}, [items]);

	const floatTop = headerH + 6;
	const floatBottom =
		mode === "stage" ? dims.h - 6 : Math.max(floatTop + 120, (dockRect?.top ?? dims.h) - 18);

	// Phones: render only as many orbs as fit with breathing room (the rest stay one tap away in
	// "Browse all names"). Picked names keep their parking slot so they can rise back out.
	const uniqueEntries = useMemo(() => {
		if (!isMobile) {
			return dedupedEntries;
		}
		const area = dims.w * Math.max(140, floatBottom - floatTop);
		const cap = Math.min(
			MOBILE_WALL_MAX,
			Math.max(
				MOBILE_WALL_MIN,
				Math.floor((area * MOBILE_WALL_FILL) / (Math.PI * (MOBILE_ORB_MIN / 2) ** 2)),
			),
		);
		const floating = new Set(
			dedupedEntries
				.filter((item) => !item.selected)
				.slice(0, cap)
				.map((item) => item.id),
		);
		const prefix = new Set(dedupedEntries.slice(0, cap).map((item) => item.id));
		return dedupedEntries.filter(
			(item) => floating.has(item.id) || (item.selected && prefix.has(item.id)),
		);
	}, [isMobile, dedupedEntries, dims.w, floatBottom, floatTop]);

	const floatingCount = useMemo(
		() => uniqueEntries.filter((item) => !item.selected).length,
		[uniqueEntries],
	);

	// Adaptive orb size so every floating name fits comfortably on any screen.
	const effSize = useMemo(() => {
		const [minS, maxS] = isMobile ? [72, 92] : dims.w < 1024 ? [84, 112] : [92, 124];
		if (mode === "stage") {
			return minS;
		}
		const area = dims.w * Math.max(140, floatBottom - floatTop);
		const ideal = Math.sqrt((area * 0.34) / Math.max(1, floatingCount));
		return Math.round(Math.min(maxS, Math.max(minS, ideal)) / 4) * 4;
	}, [isMobile, dims.w, mode, floatBottom, floatTop, floatingCount]);

	const geoRef = useRef({ floatTop, floatBottom, dockRect, mode, isMobile, effSize, dims });
	geoRef.current = { floatTop, floatBottom, dockRect, mode, isMobile, effSize, dims };

	const uniqueEntriesRef = useRef(uniqueEntries);
	uniqueEntriesRef.current = uniqueEntries;

	const bodiesRef = useRef<BodyState[]>([]);
	const bodyIdsRef = useRef<string[]>([]);

	const getParkPoint = useCallback((i: number) => {
		const g = geoRef.current;
		const d = g.dockRect;
		const cx = d ? d.left + d.width / 2 : g.dims.w / 2;
		const cy = d ? (g.mode === "stage" ? d.top + d.height * 0.45 : d.top + 28) : g.dims.h - 40;
		return { x: cx + ((i % 7) - 3) * 10, y: cy };
	}, []);

	// Initialize / re-home bodies without resetting existing positions.
	useEffect(() => {
		const entries = uniqueEntries;
		const count = entries.length;
		const r = effSize / 2;
		const inset = isMobile ? 18 : 8;
		const minX = r + inset;
		const maxX = Math.max(minX + 10, dims.w - r - inset);
		const minY = floatTop + r;
		const maxY = Math.max(minY + 20, floatBottom - r);
		const usableW = Math.max(100, maxX - minX);
		const usableH = Math.max(60, maxY - minY);
		const homeCount = Math.max(1, floatingCount);
		const cols = Math.max(1, Math.round(Math.sqrt((homeCount * usableW) / usableH)));
		const rows = Math.max(1, Math.ceil(homeCount / cols));
		const cellW = usableW / cols;
		const cellH = usableH / rows;

		const prevIndexById = new Map(bodyIdsRef.current.map((id, idx) => [id, idx]));
		bodyIdsRef.current = entries.map((entry) => entry.id);
		let homeIdx = 0;
		const next: BodyState[] = [];
		for (let i = 0; i < count; i++) {
			const isSel = Boolean(entries[i]?.selected);
			const slot = isSel ? i : homeIdx++;
			const col = slot % cols;
			const row = Math.floor(slot / cols) % rows;
			const jitterX = (((i * 0.6180339887) % 1) - 0.5) * cellW * 0.3;
			const jitterY = (((i * 0.3819660113) % 1) - 0.5) * cellH * 0.3;
			const homeX = Math.min(maxX, Math.max(minX, minX + (col + 0.5) * cellW + jitterX));
			const homeY = Math.min(maxY, Math.max(minY, minY + (row + 0.5) * cellH + jitterY));
			const prevIdx = prevIndexById.get(entries[i]?.id ?? "");
			const existing = prevIdx === undefined ? undefined : bodiesRef.current[prevIdx];
			if (existing) {
				const justReleased = existing.wasSelected && !isSel;
				const body: BodyState = { ...existing, homeX, homeY, wasSelected: isSel };
				if (justReleased) {
					const park = getParkPoint(i);
					body.x = park.x;
					body.y = park.y;
					body.rising = true;
					body.vy = -Math.max(speed * 4.8, 280);
					body.vx = (body.x < dims.w / 2 ? -1 : 1) * Math.max(speed * 2.2, 95) + ((i % 3) - 1) * 35;
				}
				next.push(body);
				continue;
			}
			const angle = i * 2.399963229728653;
			const baseSpeed = speed * (0.65 + ((i * 0.31) % 0.7));
			const park = getParkPoint(i);
			next.push({
				x: isSel ? park.x : homeX,
				y: isSel ? park.y : homeY,
				vx: Math.cos(angle) * baseSpeed,
				vy: Math.sin(angle) * baseSpeed,
				phase: (i * 1.17) % (Math.PI * 2),
				homeX,
				homeY,
				wasSelected: isSel,
			});
		}
		bodiesRef.current = next;
	}, [
		uniqueEntries,
		dims.w,
		effSize,
		speed,
		floatTop,
		floatBottom,
		floatingCount,
		getParkPoint,
		isMobile,
	]);

	const clearTargetedOrbs = useCallback(() => {
		for (const idx of targetedIndicesRef.current) {
			nodeRefs.current[idx]?.querySelector(".drift-wall__tile")?.classList.remove("is-targeted");
		}
		targetedIndicesRef.current.clear();
	}, []);

	const syncMarqueeTargets = useCallback(
		(left: number, top: number, right: number, bottom: number) => {
			const bodies = bodiesRef.current;
			const entries = uniqueEntriesRef.current;
			const hitPad = geoRef.current.effSize * 0.32;
			const nextSet = new Set<number>();
			for (let i = 0; i < bodies.length; i++) {
				const entry = entries[i];
				const b = bodies[i];
				if (!entry || !b || entry.selected || entry.locked) {
					continue;
				}
				const inside =
					b.x + hitPad >= left &&
					b.x - hitPad <= right &&
					b.y + hitPad >= top &&
					b.y - hitPad <= bottom;
				const tile = nodeRefs.current[i]?.querySelector(".drift-wall__tile");
				if (inside) {
					nextSet.add(i);
					tile?.classList.add("is-targeted");
				} else {
					tile?.classList.remove("is-targeted");
				}
			}
			targetedIndicesRef.current = nextSet;
			return nextSet.size;
		},
		[],
	);

	useEffect(() => {
		const animate = (ts: number) => {
			if (document.hidden) {
				lastTsRef.current = null;
				rafRef.current = requestAnimationFrame(animate);
				return;
			}
			if (lastTsRef.current === null) {
				lastTsRef.current = ts;
			}
			const dt = Math.min(0.035, Math.max(0.001, (ts - lastTsRef.current) / 1000));
			lastTsRef.current = ts;

			const g = geoRef.current;
			const bodies = bodiesRef.current;
			const entries = uniqueEntriesRef.current;
			const count = bodies.length;
			const r = g.effSize / 2;
			const inset = g.isMobile ? 18 : 8;
			const minX = r + inset;
			const maxX = Math.max(minX + 10, g.dims.w - r - inset);
			const minY = g.floatTop + r;
			const maxY = Math.max(minY + 20, g.floatBottom - r);
			const minDist = g.effSize + Math.max(6, gap * 0.5);
			const isStage = g.mode === "stage";
			const ptr = pointerRef.current;
			const hoveredIdx = hoveredIndexRef.current;
			const isMarqueeDragging = dragRef.current.isMarquee;
			const ambient = isStage ? 0.6 : 1;

			for (let i = 0; i < count; i++) {
				const b = bodies[i];
				const item = entries[i];
				if (!b || !item) {
					continue;
				}
				if (item.selected) {
					const park = getParkPoint(i);
					b.x = park.x;
					b.y = park.y;
					b.vx = 0;
					b.vy = 0;
					continue;
				}
				if (reduced) {
					b.x = Math.min(maxX, Math.max(minX, b.homeX));
					b.y = Math.min(maxY, Math.max(minY, b.homeY));
					continue;
				}

				// Just released from the dock: rise out from behind it first.
				if (b.rising && (isStage || b.y <= maxY + 2)) {
					b.rising = false;
				}
				if (!isStage && b.rising) {
					b.vy = -Math.max(Math.abs(b.vy), speed * 4.2, 240);
					b.y += b.vy * dt;
					b.x = Math.min(maxX, Math.max(minX, b.x + b.vx * dt));
					continue;
				}

				if (isMarqueeDragging && targetedIndicesRef.current.has(i)) {
					b.vx *= Math.exp(-dt * 11);
					b.vy *= Math.exp(-dt * 11);
				} else if (!isStage && pauseOnHover && hoveredIdx === i && !isMarqueeDragging) {
					b.vx *= Math.exp(-dt * 12);
					b.vy *= Math.exp(-dt * 12);
				} else {
					b.phase += dt * 0.9;
					b.vx += Math.cos(b.phase) * 8 * dt;
					b.vy += Math.sin(b.phase * 1.13) * 8 * dt;

					if (
						!isStage &&
						ptr.active &&
						!ptr.inSlot &&
						!isMarqueeDragging &&
						ptr.y < g.floatBottom
					) {
						const dx = ptr.x - b.x;
						const dy = ptr.y - b.y;
						const dist = Math.hypot(dx, dy) || 1;
						const attractRadius = Math.max(g.dims.w, g.dims.h) * 0.55;
						if (dist < attractRadius && dist > r * 0.85) {
							const falloff = 1 - dist / attractRadius;
							const pull = 175 * falloff * (0.6 + falloff * 0.6);
							b.vx += (dx / dist) * pull * dt;
							b.vy += (dy / dist) * pull * dt;
						}
					}

					const curSpeed = Math.hypot(b.vx, b.vy) || 1;
					const minSpeed = speed * 0.55 * ambient;
					const maxSpeed = (ptr.active && !isStage ? speed * 3.8 : speed * 2.1) * ambient;
					if (curSpeed > maxSpeed) {
						const s = maxSpeed / curSpeed;
						b.vx *= s;
						b.vy *= s;
					} else if (curSpeed < minSpeed) {
						const boost = (minSpeed - curSpeed) * 1.8 * dt;
						b.vx += (b.vx / curSpeed) * boost;
						b.vy += (b.vy / curSpeed) * boost;
					}
				}

				b.x += b.vx * dt;
				b.y += b.vy * dt;
				const restitution = 0.92;
				if (b.x < minX) {
					b.x = minX;
					b.vx = Math.abs(b.vx) * restitution;
				} else if (b.x > maxX) {
					b.x = maxX;
					b.vx = -Math.abs(b.vx) * restitution;
				}
				if (b.y < minY) {
					b.y = minY;
					b.vy = Math.abs(b.vy) * restitution;
				} else if (b.y > maxY) {
					b.y = maxY;
					b.vy = -Math.abs(b.vy) * restitution;
				}
			}

			// Pairwise elastic collisions between visible floating orbs
			if (!reduced) {
				for (let i = 0; i < count; i++) {
					const a = bodies[i];
					if (!a || a.rising || entries[i]?.selected) {
						continue;
					}
					for (let j = i + 1; j < count; j++) {
						const b = bodies[j];
						if (!b || b.rising || entries[j]?.selected) {
							continue;
						}
						const dx = b.x - a.x;
						const dy = b.y - a.y;
						const distSq = dx * dx + dy * dy;
						if (distSq >= minDist * minDist || distSq <= 0.0001) {
							continue;
						}
						const dist = Math.sqrt(distSq);
						const nx = dx / dist;
						const ny = dy / dist;
						const overlap = (minDist - dist) * 0.5;
						if (hoveredIdx === i) {
							b.x += nx * overlap * 2;
							b.y += ny * overlap * 2;
						} else if (hoveredIdx === j) {
							a.x -= nx * overlap * 2;
							a.y -= ny * overlap * 2;
						} else {
							a.x -= nx * overlap;
							a.y -= ny * overlap;
							b.x += nx * overlap;
							b.y += ny * overlap;
						}
						const velAlongNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
						if (velAlongNormal < 0) {
							const impulse = -(1 + 0.85) * velAlongNormal * 0.5;
							if (hoveredIdx !== i) {
								a.vx -= impulse * nx;
								a.vy -= impulse * ny;
							}
							if (hoveredIdx !== j) {
								b.vx += impulse * nx;
								b.vy += impulse * ny;
							}
						}
					}
				}
			}

			for (let i = 0; i < count; i++) {
				const b = bodies[i];
				if (b && !entries[i]?.selected && !(g.mode !== "stage" && b.rising)) {
					b.x = Math.min(maxX, Math.max(minX, b.x));
					b.y = Math.min(maxY, Math.max(minY, b.y));
				}
				const el = nodeRefs.current[i];
				if (!b || !el) {
					continue;
				}
				el.style.transform = `translate3d(${(b.x - r).toFixed(1)}px, ${(b.y - r).toFixed(1)}px, 0)`;
			}

			// Little mouse (rodent) cursor + swishing tail — the cat orbs chase it!
			const cursorEl = mouseCursorRef.current;
			if (cursorEl && !g.isMobile) {
				const moveDx = ptr.x - ptr.prevX;
				const moveDy = ptr.y - ptr.prevY;
				const moveDist = Math.hypot(moveDx, moveDy);
				if (moveDist > 1.2) {
					const targetAngle = (Math.atan2(moveDy, moveDx) * 180) / Math.PI;
					let delta = ((targetAngle - ptr.angleDeg + 540) % 360) - 180;
					if (Number.isNaN(delta)) {
						delta = 0;
					}
					ptr.angleDeg += delta * Math.min(1, dt * 18);
					ptr.prevX = ptr.x;
					ptr.prevY = ptr.y;
				}
				const wagSpeed = 6.5 + Math.min(28, moveDist * 1.4);
				ptr.tailPhase = (ptr.tailPhase + dt * wagSpeed) % (Math.PI * 2);
				const wagAmp = reduced ? 1.5 : 4.2 + Math.min(6.5, moveDist * 0.35);
				const w1 = Math.sin(ptr.tailPhase) * wagAmp;
				const w2 = Math.cos(ptr.tailPhase * 0.85) * (wagAmp * 1.35);
				mouseTailPathRef.current?.setAttribute(
					"d",
					`M -21 0 Q -32 ${w1.toFixed(1)}, -43 ${(-w1 * 0.7).toFixed(1)} T -58 ${w2.toFixed(1)}`,
				);
				const showCursor = ptr.active && !ptr.inSlot && !isStage;
				cursorEl.style.opacity = showCursor ? "1" : "0";
				cursorEl.style.transform = `translate3d(${ptr.x.toFixed(1)}px, ${ptr.y.toFixed(1)}px, 0) rotate(${ptr.angleDeg.toFixed(1)}deg) scale(${ptr.pressing ? 0.91 : 1})`;
			}

			rafRef.current = requestAnimationFrame(animate);
		};
		rafRef.current = requestAnimationFrame(animate);
		return () => {
			if (rafRef.current !== null) {
				cancelAnimationFrame(rafRef.current);
			}
		};
	}, [gap, pauseOnHover, reduced, speed, getParkPoint]);

	const releaseHover = useCallback(() => {
		hoveredIndexRef.current = -1;
		activeTileElRef.current?.classList.remove("is-active");
		activeTileElRef.current = null;
	}, []);

	const handlePointerDown = useCallback(
		(e: React.PointerEvent<HTMLDivElement>) => {
			if (e.button !== 0 || isInSlot(e.target)) {
				return;
			}
			const rect = e.currentTarget.getBoundingClientRect();
			const x = e.clientX - rect.left;
			const y = e.clientY - rect.top;
			pointerRef.current.x = x;
			pointerRef.current.y = y;
			pointerRef.current.active = true;
			pointerRef.current.pressing = true;
			if (mode === "stage") {
				return;
			}
			dragRef.current = {
				active: true,
				isMarquee: false,
				pointerId: e.pointerId,
				startX: x,
				startY: y,
				suppressClickUntil: dragRef.current.suppressClickUntil,
			};
		},
		[mode],
	);

	const handlePointerMove = useCallback(
		(e: React.PointerEvent<HTMLDivElement>) => {
			const rect = e.currentTarget.getBoundingClientRect();
			const x = e.clientX - rect.left;
			const y = e.clientY - rect.top;
			pointerRef.current.x = x;
			pointerRef.current.y = y;
			pointerRef.current.active = true;
			pointerRef.current.inSlot = isInSlot(e.target);

			if (dragRef.current.active && mode !== "stage") {
				const dist = Math.hypot(x - dragRef.current.startX, y - dragRef.current.startY);
				if (!dragRef.current.isMarquee && dist > 6) {
					dragRef.current.isMarquee = true;
					releaseHover();
					const pid = dragRef.current.pointerId;
					if (pid !== null && !e.currentTarget.hasPointerCapture?.(pid)) {
						try {
							e.currentTarget.setPointerCapture?.(pid);
						} catch {
							// Ignore pointer capture errors on synthetic events
						}
					}
				}
				if (dragRef.current.isMarquee) {
					const left = Math.max(0, Math.min(dragRef.current.startX, x));
					const top = Math.max(0, Math.min(dragRef.current.startY, y));
					const right = Math.min(dims.w, Math.max(dragRef.current.startX, x));
					const bottom = Math.min(dims.h, Math.max(dragRef.current.startY, y));
					const targetedCount = syncMarqueeTargets(left, top, right, bottom);
					setMarqueeBox({
						left,
						top,
						width: Math.max(2, right - left),
						height: Math.max(2, bottom - top),
						targetedCount,
					});
					return;
				}
			}

			const tile = (e.target as HTMLElement | null)?.closest?.(
				"[data-tile-id]",
			) as HTMLElement | null;
			if (!tile) {
				releaseHover();
				return;
			}
			const bodyIndex = Number(tile.dataset.col);
			if (!Number.isNaN(bodyIndex) && bodyIndex !== hoveredIndexRef.current) {
				hoveredIndexRef.current = bodyIndex;
				activeTileElRef.current?.classList.remove("is-active");
				tile.classList.add("is-active");
				activeTileElRef.current = tile;
			}
		},
		[dims.w, dims.h, mode, releaseHover, syncMarqueeTargets],
	);

	const finalizePointerUp = useCallback(
		(e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
			pointerRef.current.pressing = false;
			if (!dragRef.current.active) {
				return;
			}
			const wasMarquee = dragRef.current.isMarquee;
			const pid = dragRef.current.pointerId;
			dragRef.current.active = false;
			dragRef.current.isMarquee = false;
			dragRef.current.pointerId = null;
			if (pid !== null && e.currentTarget.hasPointerCapture?.(pid)) {
				try {
					e.currentTarget.releasePointerCapture?.(pid);
				} catch {
					// Ignore release errors
				}
			}
			if (!wasMarquee) {
				return;
			}
			dragRef.current.suppressClickUntil = performance.now() + 160;
			const captured = Array.from(targetedIndicesRef.current);
			clearTargetedOrbs();
			setMarqueeBox(null);
			if (cancelled || captured.length === 0) {
				return;
			}
			const entries = uniqueEntriesRef.current;
			const capturedItems = captured
				.map((i) => entries[i])
				.filter((item): item is DriftWallItem => Boolean(item && !item.selected && !item.locked));
			if (capturedItems.length === 0) {
				return;
			}
			if (onItemsBatchSelect) {
				onItemsBatchSelect(capturedItems);
			} else {
				for (const item of capturedItems) {
					onItemClick?.(item);
				}
			}
		},
		[clearTargetedOrbs, onItemsBatchSelect, onItemClick],
	);

	const activateTileFromEvent = useCallback(
		(target: EventTarget | null) => {
			if (mode === "stage") {
				return false;
			}
			const tile = (target as HTMLElement | null)?.closest?.(
				"[data-tile-id]",
			) as HTMLElement | null;
			if (!tile) {
				return false;
			}
			const item = uniqueEntriesRef.current[Number(tile.dataset.col)];
			if (!item || item.selected) {
				return false;
			}
			onItemClick?.(item);
			return true;
		},
		[mode, onItemClick],
	);

	const handleClickDelegated = useCallback(
		(e: React.MouseEvent<HTMLDivElement>) => {
			if (performance.now() < dragRef.current.suppressClickUntil) {
				e.preventDefault();
				return;
			}
			activateTileFromEvent(e.target);
		},
		[activateTileFromEvent],
	);

	const handleKeyDownDelegated = useCallback(
		(e: React.KeyboardEvent<HTMLDivElement>) => {
			if (e.key !== "Enter" && e.key !== " ") {
				return;
			}
			if (activateTileFromEvent(e.target)) {
				e.preventDefault();
			}
		},
		[activateTileFromEvent],
	);

	// Forcefield ripple on the dock whenever picks / matches change
	const [rippleKey, setRippleKey] = useState(0);
	const prevPulseRef = useRef(pulseKey);
	useEffect(() => {
		if (prevPulseRef.current !== pulseKey) {
			prevPulseRef.current = pulseKey;
			setRippleKey((k) => k + 1);
		}
	}, [pulseKey]);

	const isStage = mode === "stage";
	const dockWidth = `min(1120px, calc(100% - ${isMobile ? 16 : 48}px))`;
	// Keep the dock's buttons clear of the iOS home indicator (viewport-fit=cover).
	const dockBottom = `calc(${bottomMargin}px + env(safe-area-inset-bottom, 0px))`;
	const dockStyle: CSSProperties = isStage
		? { width: dockWidth, top: headerH + 4, bottom: dockBottom }
		: { width: dockWidth, bottom: dockBottom, maxHeight: isMobile ? "50%" : "46%" };

	return (
		<div
			ref={containerRef}
			className={`drift-wall ${isMobile ? "" : "drift-wall--custom-cursor"} ${reduced ? "drift-wall--reduced" : ""} ${className}`}
			onClick={handleClickDelegated}
			onKeyDown={handleKeyDownDelegated}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={(e) => finalizePointerUp(e, false)}
			onPointerCancel={(e) => finalizePointerUp(e, true)}
			onPointerEnter={(e) => {
				const rect = e.currentTarget.getBoundingClientRect();
				const x = e.clientX - rect.left;
				const y = e.clientY - rect.top;
				Object.assign(pointerRef.current, { x, y, prevX: x, prevY: y, active: true });
			}}
			onPointerLeave={(e) => {
				pointerRef.current.active = false;
				pointerRef.current.pressing = false;
				releaseHover();
				if (dragRef.current.active) {
					finalizePointerUp(e, false);
				}
			}}
		>
			<div className="relative h-full w-full overflow-clip">
				{/* Floating contender orbs */}
				<div
					role="group"
					aria-label={
						isStage
							? "Names not in this bracket"
							: "Floating cat names — tap one to pick it. Keyboard users: use Browse all names."
					}
					className={`absolute inset-0 transition-opacity duration-500 ${isStage ? "opacity-45" : "opacity-100"}`}
				>
					{uniqueEntries.map((item, i) => {
						const hidden = Boolean(item.selected);
						return (
							<div
								key={item.id}
								ref={(el) => {
									nodeRefs.current[i] = el;
								}}
								inert={hidden || isStage}
								aria-hidden={hidden || isStage ? true : undefined}
								className={`absolute top-0 left-0 z-10 will-change-transform transition-opacity duration-300 ${
									hidden ? "pointer-events-none opacity-0" : "opacity-100"
								}`}
								style={{ width: `${effSize}px`, height: `${effSize}px` }}
							>
								<DriftWallTile
									tileId={`orb-${item.id}`}
									col={i}
									width={effSize}
									height={effSize}
									name={item.title}
									orbitText={item.subtitle || ""}
									isSelected={false}
									focusable={false}
								/>
							</div>
						);
					})}
				</div>

				{/* Atmosphere: edge vignette, deepened behind the stage so it reads as foreground */}
				<div aria-hidden="true" className={`drift-wall__vignette ${isStage ? "is-stage" : ""}`} />
				{/* Horizon: orbs dissolve into the dock instead of being clipped by its edge */}
				{!isStage && dockRect && (
					<div
						aria-hidden="true"
						className="drift-wall__horizon"
						style={{ top: Math.max(0, dockRect.top - 72), height: 100 }}
					/>
				)}
				{/* Header slot (title, instructions, player name) */}
				<div
					ref={headerRef}
					{...{ [SLOT_ATTR]: "true" }}
					className="pointer-events-none absolute inset-x-0 top-0 z-30"
				>
					{header}
				</div>

				{/* Dock / stage slot */}
				{dock && (
					<div
						ref={dockRef}
						{...{ [SLOT_ATTR]: "true" }}
						className="pointer-events-auto cursor-auto absolute left-1/2 z-20 flex -translate-x-1/2 flex-col"
						style={dockStyle}
					>
						<div
							aria-hidden="true"
							className="pointer-events-none absolute top-0 left-8 right-8 z-10 h-px bg-gradient-to-r from-transparent via-[#e6c37a] to-transparent opacity-50"
						/>
						<AnimatePresence>
							{rippleKey > 0 && !reduced && (
								<motion.div
									key={rippleKey}
									aria-hidden="true"
									initial={{ opacity: 0.8, scaleX: 0.35, scaleY: 0.2 }}
									animate={{ opacity: 0, scaleX: 1.3, scaleY: 1.45 }}
									exit={{ opacity: 0 }}
									transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
									className="pointer-events-none absolute inset-x-0 -top-6 h-32 rounded-full"
									style={{
										background:
											"radial-gradient(ellipse at 50% 0%, oklch(var(--accent) / 0.2) 0%, oklch(var(--secondary-accent) / 0.08) 48%, transparent 78%)",
									}}
								/>
							)}
						</AnimatePresence>
						<div className="sanctuary-panel relative flex min-h-0 flex-1 flex-col overflow-hidden">
							{dock}
						</div>
					</div>
				)}

				{/* Marquee selection net */}
				{marqueeBox && (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute z-40 rounded-[2px] border border-dashed border-[#e6c37a] bg-[#e6c37a]/8"
						style={{
							left: `${marqueeBox.left}px`,
							top: `${marqueeBox.top}px`,
							width: `${marqueeBox.width}px`,
							height: `${marqueeBox.height}px`,
							boxShadow:
								"0 0 28px -4px oklch(var(--secondary-accent) / 0.48), inset 0 0 18px 0 oklch(var(--accent) / 0.22)",
						}}
					>
						{marqueeBox.targetedCount > 0 && (
							<div className="absolute -top-8 left-2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-[#e6c37a] px-3 py-1 text-xs font-bold text-secondary-foreground shadow-md">
								<span className="font-mono tabular-nums">+{marqueeBox.targetedCount}</span>
								<span>
									{marqueeBox.targetedCount === 1 ? "cat name in net" : "cat names in net"}
								</span>
							</div>
						)}
					</div>
				)}

				{/* Custom animated mouse (rodent) cursor — the cat orbs chase this mouse! */}
				{!isMobile && (
					<div
						ref={mouseCursorRef}
						aria-hidden="true"
						className="pointer-events-none absolute top-0 left-0 z-50 opacity-0 will-change-transform transition-opacity duration-150"
						style={{ width: 0, height: 0 }}
					>
						<svg
							width="96"
							height="64"
							viewBox="-64 -32 80 64"
							className="overflow-visible -translate-x-[64px] -translate-y-[32px]"
							style={{
								filter:
									"drop-shadow(0 4px 12px rgba(0, 0, 0, 0.48)) drop-shadow(0 0 10px oklch(var(--accent) / 0.45))",
							}}
						>
							<defs>
								<linearGradient id="mouse-fur-grad" x1="1" y1="0" x2="0" y2="0">
									<stop offset="0%" stopColor="#f6efe4" />
									<stop offset="65%" stopColor="#d9cbb8" />
									<stop offset="100%" stopColor="#a8988a" />
								</linearGradient>
							</defs>
							<path
								ref={mouseTailPathRef}
								d="M -21 0 Q -32 4, -43 -3 T -58 5"
								fill="none"
								stroke="var(--primary)"
								strokeWidth="2.8"
								strokeLinecap="round"
							/>
							<ellipse cx="-17" cy="-8.5" rx="3.2" ry="1.8" fill="#ff6b7a" />
							<ellipse cx="-17" cy="8.5" rx="3.2" ry="1.8" fill="#ff6b7a" />
							<path
								d="M 0 0 C -3 -6.5, -9 -10.5, -15 -10.5 C -21.5 -10.5, -24.5 -5.8, -24.5 0 C -24.5 5.8, -21.5 10.5, -15 10.5 C -9 10.5, -3 6.5, 0 0 Z"
								fill="url(#mouse-fur-grad)"
								stroke="#3a2c3f"
								strokeWidth="1.4"
							/>
							<g transform="translate(-8.5, -8.2) rotate(-18)">
								<circle cx="0" cy="0" r="5.2" fill="#d9cbb8" stroke="#3a2c3f" strokeWidth="1.2" />
								<circle cx="0.4" cy="0.2" r="3.1" fill="var(--primary)" opacity="0.85" />
							</g>
							<g transform="translate(-8.5, 8.2) rotate(18)">
								<circle cx="0" cy="0" r="5.2" fill="#d9cbb8" stroke="#3a2c3f" strokeWidth="1.2" />
								<circle cx="0.4" cy="-0.2" r="3.1" fill="var(--primary)" opacity="0.85" />
							</g>
							<g stroke="#e6c37a" strokeWidth="1" strokeLinecap="round" opacity="0.9">
								<line x1="-2.5" y1="-2.2" x2="4.5" y2="-8.5" />
								<line x1="-3.5" y1="-3" x2="2.5" y2="-11.5" />
								<line x1="-4.5" y1="-3.2" x2="-1" y2="-12" />
								<line x1="-2.5" y1="2.2" x2="4.5" y2="8.5" />
								<line x1="-3.5" y1="3" x2="2.5" y2="11.5" />
								<line x1="-4.5" y1="3.2" x2="-1" y2="12" />
							</g>
							<circle cx="-4.8" cy="-3.3" r="1.65" fill="#120e16" />
							<circle cx="-4.3" cy="-3.6" r="0.6" fill="#ffffff" />
							<circle cx="-4.8" cy="3.3" r="1.65" fill="#120e16" />
							<circle cx="-4.3" cy="3.0" r="0.6" fill="#ffffff" />
							<circle
								cx="0"
								cy="0"
								r="2.4"
								fill="var(--primary)"
								stroke="#ffffff"
								strokeWidth="0.6"
							/>
						</svg>
					</div>
				)}
			</div>
		</div>
	);
});

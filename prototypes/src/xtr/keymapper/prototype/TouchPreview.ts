interface TouchPreviewController {
  destroy: () => void;
}

declare global {
  interface Window {
    __xtmapperTouchPreview?: {
      readonly state: "idle" | "pressed" | "dragging";
      readonly cursorVisible: boolean;
      readonly activeScroller: string | null;
    };
    __xtmapperTouchPreviewReady?: boolean;
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(
    'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], input[type="range"]'
  ));
}

function isScrollable(element: HTMLElement, deltaX: number, deltaY: number): "x" | "y" | null {
  const style = getComputedStyle(element);
  const vertical = Math.abs(deltaY) >= Math.abs(deltaX);
  if (vertical) {
    const max = element.scrollHeight - element.clientHeight;
    if (max <= 1 || !["auto", "scroll", "overlay"].includes(style.overflowY)) return null;
    if (deltaY < 0 && element.scrollTop >= max - 1) return null;
    if (deltaY > 0 && element.scrollTop <= 1) return null;
    return "y";
  }

  const max = element.scrollWidth - element.clientWidth;
  if (max <= 1 || !["auto", "scroll", "overlay"].includes(style.overflowX)) return null;
  if (deltaX < 0 && element.scrollLeft >= max - 1) return null;
  if (deltaX > 0 && element.scrollLeft <= 1) return null;
  return "x";
}

export function installTouchPreview(root: HTMLElement): TouchPreviewController {
  const cursorLayer = document.createElement("div");
  cursorLayer.className = "touch-preview-cursor-layer";
  cursorLayer.setAttribute("aria-hidden", "true");
  const cursor = document.createElement("div");
  cursor.className = "touch-preview-cursor";
  cursorLayer.append(cursor);
  document.body.append(cursorLayer);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pointerId: number | null = null;
  let phase: "idle" | "pressed" | "dragging" = "idle";
  let startTarget: HTMLElement | null = null;
  let lastX = 0;
  let lastY = 0;
  let startX = 0;
  let startY = 0;
  let lastMoveAt = 0;
  let velocityX = 0;
  let velocityY = 0;
  let activeScroller: HTMLElement | null = null;
  let cursorFrame = 0;
  let cursorX = 0;
  let cursorY = 0;
  let clickSuppression = false;
  let inertiaFrame = 0;

  const postToParent = (type: string, details: Record<string, unknown> = {}) => {
    if (window.parent !== window) {
      window.parent.postMessage({ type, ...details }, window.location.origin);
    }
  };

  const renderCursor = () => {
    cursorFrame = 0;
    cursor.style.transform = "translate3d(" + (cursorX - 13) + "px," + (cursorY - 13) + "px,0)";
  };

  const moveCursor = (event: PointerEvent) => {
    cursorX = event.clientX;
    cursorY = event.clientY;
    cursor.hidden = false;
    if (!cursorFrame) cursorFrame = requestAnimationFrame(renderCursor);
  };

  const stopInertia = () => {
    cancelAnimationFrame(inertiaFrame);
    inertiaFrame = 0;
  };

  const cancelGesture = (reason: string) => {
    if (pointerId === null) return;
    const cancelledId = pointerId;
    pointerId = null;
    phase = "idle";
    startTarget = null;
    activeScroller = null;
    root.classList.remove("touch-preview-pressed", "touch-preview-dragging");
    cursor.classList.remove("touch-preview-cursor--pressed");
    postToParent("xtmapper-touch-gesture-cancelled", { pointerId: cancelledId, reason });
  };

  const startInertia = () => {
    if (!activeScroller || reducedMotion) return;
    const vertical = Math.abs(velocityY) >= Math.abs(velocityX);
    let velocity = vertical ? velocityY : velocityX;
    if (Math.abs(velocity) < 0.12) return;
    let previous = performance.now();
    const tick = (now: number) => {
      if (!activeScroller) return;
      const elapsed = Math.min(32, now - previous);
      previous = now;
      const element = activeScroller;
      if (vertical) element.scrollTop -= velocity * elapsed;
      else element.scrollLeft -= velocity * elapsed;
      velocity *= Math.pow(0.92, elapsed / 16.67);
      if (Math.abs(velocity) > 0.025) inertiaFrame = requestAnimationFrame(tick);
      else stopInertia();
    };
    inertiaFrame = requestAnimationFrame(tick);
  };

  const finishGesture = (event: PointerEvent | null, cancelled = false, reason = "pointer-up") => {
    if (pointerId === null || (event && event.pointerId !== pointerId)) return;
    const completedId = pointerId;
    const wasDragging = phase === "dragging";
    if (wasDragging && !cancelled) startInertia();
    pointerId = null;
    phase = "idle";
    startTarget = null;
    root.classList.remove("touch-preview-pressed", "touch-preview-dragging");
    cursor.classList.remove("touch-preview-cursor--pressed");
    if (wasDragging) {
      clickSuppression = true;
      window.setTimeout(() => { clickSuppression = false; }, 0);
    }
    postToParent(cancelled ? "xtmapper-touch-gesture-cancelled" : "xtmapper-touch-gesture-end", {
      pointerId: completedId,
      reason
    });
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!root.contains(event.target as Node) || event.pointerType !== "mouse" ||
        event.button !== 0 || isEditableTarget(event.target) || pointerId !== null) return;
    stopInertia();
    pointerId = event.pointerId;
    phase = "pressed";
    startTarget = event.target instanceof HTMLElement ? event.target : null;
    startX = lastX = event.clientX;
    startY = lastY = event.clientY;
    lastMoveAt = performance.now();
    velocityX = velocityY = 0;
    activeScroller = null;
    root.classList.add("touch-preview-pressed");
    cursor.classList.add("touch-preview-cursor--pressed");
    moveCursor(event);
    postToParent("xtmapper-touch-gesture-start", {
      pointerId: event.pointerId,
      pointerType: event.pointerType
    });
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && root.contains(event.target as Node)) moveCursor(event);
    if (pointerId === null || event.pointerId !== pointerId) return;

    const now = performance.now();
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    if (phase === "pressed" && Math.max(Math.abs(event.clientX - startX), Math.abs(event.clientY - startY)) >= 8) {
      phase = "dragging";
      root.classList.remove("touch-preview-pressed");
      root.classList.add("touch-preview-dragging");
      cursor.classList.remove("touch-preview-cursor--pressed");
    }
    if (phase !== "dragging") return;

    let element = startTarget;
    let axis: "x" | "y" | null = null;
    while (element && root.contains(element)) {
      axis = isScrollable(element, dx, dy);
      if (axis) break;
      element = element.parentElement;
    }
    if (element && axis) {
      activeScroller = element;
      if (axis === "y") element.scrollTop -= dy;
      else element.scrollLeft -= dx;
      event.preventDefault();
    }
    const elapsed = Math.max(1, now - lastMoveAt);
    velocityX = dx / elapsed;
    velocityY = dy / elapsed;
    lastX = event.clientX;
    lastY = event.clientY;
    lastMoveAt = now;
  };

  const onPointerUp = (event: PointerEvent) => finishGesture(event);
  const onPointerCancel = (event: PointerEvent) => finishGesture(event, true, "pointer-cancel");
  const onPointerLeave = (event: PointerEvent) => {
    if (pointerId !== null && event.pointerId === pointerId && !root.contains(event.relatedTarget as Node | null)) {
      finishGesture(event, true, "left-activity");
      cursor.hidden = true;
    }
  };
  const onClick = (event: MouseEvent) => {
    if (!clickSuppression || !root.contains(event.target as Node)) return;
    clickSuppression = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const onWindowBlur = () => {
    cancelGesture("window-blur");
    cursor.hidden = true;
    stopInertia();
  };
  const onVisibility = () => {
    if (document.hidden) onWindowBlur();
  };
  const onParentMessage = (event: MessageEvent) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return;
    const data = event.data as { type?: string; pointerId?: number; reason?: string } | null;
    if (data?.type === "xtmapper-touch-cancel" && data.pointerId === pointerId) {
      cancelGesture(data.reason || "parent-cancel");
    }
  };
  const onRootPointerMove = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && root.contains(event.target as Node)) moveCursor(event);
  };
  const onRootPointerOut = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && root.contains(event.target as Node) &&
        (!event.relatedTarget || !root.contains(event.relatedTarget as Node))) {
      if (pointerId !== null) finishGesture(event, true, "left-activity");
      cursor.hidden = true;
    }
  };

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointermove", onPointerMove, { capture: true, passive: false });
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerCancel, true);
  document.addEventListener("click", onClick, true);
  root.addEventListener("pointerout", onRootPointerOut, true);
  window.addEventListener("blur", onWindowBlur);
  window.addEventListener("message", onParentMessage);
  document.addEventListener("visibilitychange", onVisibility);
  root.addEventListener("wheel", stopInertia, { capture: true, passive: true });
  root.addEventListener("pointermove", onRootPointerMove, true);

  window.__xtmapperTouchPreview = {
    get state() { return phase; },
    get cursorVisible() { return !cursor.hidden; },
    get activeScroller() { return activeScroller?.className || activeScroller?.id || null; }
  };
  window.__xtmapperTouchPreviewReady = true;

  return {
    destroy: () => {
      cancelGesture("touch-preview-destroyed");
      stopInertia();
      cancelAnimationFrame(cursorFrame);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointermove", onPointerMove, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("pointercancel", onPointerCancel, true);
      document.removeEventListener("click", onClick, true);
      root.removeEventListener("pointerout", onRootPointerOut, true);
      root.removeEventListener("pointermove", onRootPointerMove, true);
      root.removeEventListener("wheel", stopInertia, true);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("message", onParentMessage);
      document.removeEventListener("visibilitychange", onVisibility);
      cursorLayer.remove();
      delete window.__xtmapperTouchPreview;
      delete window.__xtmapperTouchPreviewReady;
    }
  };
}

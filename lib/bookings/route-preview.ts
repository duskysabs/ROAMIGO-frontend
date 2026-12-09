import { parseMapRoute, routeKey, routeMatches, type MapRoute } from "./route-map";

export type PreviewState = { key: string; phase: "empty" | "incomplete" | "loading" | "ready" | "error"; route: MapRoute | null; message: string; retryAt: number };
export type RouteRequest = (ids: string[], signal: AbortSignal) => Promise<unknown>;
export function initialPreview(ids: readonly string[]): PreviewState {
  const selected = ids.filter(Boolean).length;
  return { key: routeKey(ids), phase: !selected ? "empty" : selected !== ids.length ? "incomplete" : "loading", route: null, message: "", retryAt: 0 };
}

export function createRoutePreview(request: RouteRequest, delay = 500) {
  let snapshot = initialPreview([]);
  let ids: string[] = [];
  let version = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: AbortController | undefined;
  let pending: Promise<MapRoute | null> | null = null;
  let cached: { key: string; route: MapRoute } | null = null;
  const listeners = new Set<() => void>();
  const emit = (next: PreviewState) => { snapshot = next; listeners.forEach(listener => listener()); };
  function cancel() { version++; clearTimeout(timer); timer = undefined; abort?.abort(); pending = null; }
  function run(): Promise<MapRoute | null> {
    clearTimeout(timer);
    timer = undefined;
    if (snapshot.phase === "empty" || snapshot.phase === "incomplete") return Promise.resolve(null);
    if (snapshot.retryAt > Date.now()) return Promise.resolve(null);
    if (pending) return pending;
    const key = routeKey(ids);
    if (cached?.key === key) { emit({ ...snapshot, phase: "ready", route: cached.route, message: "" }); return Promise.resolve(cached.route); }
    const current = version;
    const ordered = [...ids];
    abort = new AbortController();
    emit({ ...snapshot, phase: "loading", route: null, message: "", retryAt: 0 });
    pending = request(ordered, abort.signal).then(body => {
      if (current !== version) return null;
      const route = parseMapRoute(body);
      if (!route || !routeMatches(route, ordered)) throw new Error("The route preview could not be read. Please try again.");
      cached = { key, route };
      emit({ key, phase: "ready", route, message: "", retryAt: 0 });
      return route;
    }).catch((failure: unknown) => {
      if (current !== version) return null;
      const status = failure && typeof failure === "object" && "status" in failure ? failure.status : undefined;
      const body = failure && typeof failure === "object" && "body" in failure ? failure.body : undefined;
      const retrySeconds = body && typeof body === "object" && "retryAfterSeconds" in body && typeof body.retryAfterSeconds === "number" ? Math.max(1, Math.min(3600, body.retryAfterSeconds)) : 60;
      const outsideArea = body && typeof body === "object" && "code" in body && body.code === "LOCATION_OUTSIDE_CEBU";
      emit({ key, phase: "error", route: null, message: outsideArea ? "Choose pickup, stops and drop-off within Cebu, Philippines." : status === 429 ? `Too many route requests. Try again in ${retrySeconds} seconds.` : "We could not calculate your route. Your locations are kept. Please try again.", retryAt: status === 429 ? Date.now() + retrySeconds * 1000 : 0 });
      return null;
    }).finally(() => { if (current === version) pending = null; });
    return pending;
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    select(next: string[], active: boolean) {
      const key = routeKey(next);
      if (key === snapshot.key && active && (pending || timer || snapshot.phase === "ready" || snapshot.phase === "error")) return;
      cancel(); ids = [...next];
      emit(initialPreview(next));
      if (active && snapshot.phase === "loading") timer = setTimeout(() => { timer = undefined; void run(); }, delay);
    },
    ensure: run,
    retry() { if (snapshot.retryAt > Date.now()) return Promise.resolve(null); cached = null; return run(); },
    dispose() { cancel(); timer = undefined; },
  };
}

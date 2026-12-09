"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import geography from "@/lib/florida-map.json";
import { normalizedTeamKey } from "@/lib/team-directory";

export type MapArea = { kind: "city" | "county"; name: string };
type Location = { name: string; count: number };
type PositionedCity = Location & { x: number; y: number };
type Label = PositionedCity & { left: number; top: number; width: number };
type CountyPath = { area: MapArea; path: Path2D };

export const mapCounties = Object.keys(geography.counties);

const cityPoints: Record<string, number[]> = geography.cityPoints;
const cityBoundaries: Record<string, string> = geography.cityBoundaries;
const [west, north, east, south] = geography.bounds;
const featuredCities = ["Orlando", "Tampa", "Jacksonville", "Miami", "Tallahassee", "Gainesville", "Key West", "Fort Myers"];
const labelHeight = 27;
const mapZoomLevels = [1, 1.5, 2, 3, 4];
const fullMapView = { level: 0, x: 0, y: 0 };
const panKeys: Record<string, [number, number]> = {
  ArrowLeft: [50, 0],
  ArrowRight: [-50, 0],
  ArrowUp: [0, 50],
  ArrowDown: [0, -50],
};

function limitPan(value: number, limit: number) {
  return Math.max(-limit, Math.min(limit, value));
}

function drawInViewport(
  surface: HTMLCanvasElement, context: CanvasRenderingContext2D, width: number, height: number,
  scale: number, offsetX: number, offsetY: number,
) {
  const pixelRatio = Math.min(window.devicePixelRatio, 2);
  const pixelWidth = Math.round(width * pixelRatio);
  const pixelHeight = Math.round(height * pixelRatio);
  if (surface.width !== pixelWidth) surface.width = pixelWidth;
  if (surface.height !== pixelHeight) surface.height = pixelHeight;
  context.resetTransform();
  context.clearRect(0, 0, pixelWidth, pixelHeight);
  context.setTransform(scale * pixelRatio, 0, 0, scale * pixelRatio, offsetX * pixelRatio, offsetY * pixelRatio);
}

function placeCityLabels(cities: PositionedCity[], width: number, height: number) {
  const labels: Label[] = [];
  for (const name of featuredCities) {
    const city = cities.find((entry) => entry.name === name);
    if (!city) continue;

    const { x, y } = city;
    const labelWidth = name.length * 6.6 + 19;
    const middle = y - labelHeight / 2;
    const left = x - labelWidth - 7;
    const right = x + 7;
    const centered = x - labelWidth / 2;
    const preferred = name === "Orlando" || name === "Jacksonville" || name === "Miami"
      ? [[right, middle], [left, middle]]
      : [[left, middle], [right, middle]];
    const positions = [...preferred, [centered, y + 8], [centered, y - labelHeight - 8]];
    const position = positions.find(([a, b]) =>
      a >= 5 && b >= 5 && a + labelWidth <= width - 5 && b + labelHeight <= height - 5 &&
      (a + labelWidth <= width - 58 || b >= 145) &&
      labels.every((label) =>
        a + labelWidth + 3 < label.left || a > label.left + label.width + 3 ||
        b + labelHeight + 3 < label.top || b > label.top + labelHeight + 3,
      ),
    );
    if (position) labels.push({ ...city, left: position[0], top: position[1], width: labelWidth });
  }
  return labels;
}

export function TeamMap({ cities, counties, selected, preview, onPreview, onSelect }: {
  cities: Location[];
  counties: Location[];
  selected: MapArea | null;
  preview: MapArea | null;
  onPreview: (area: MapArea) => void;
  onSelect: (area: MapArea) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const paths = useRef<{ state: Path2D; counties: CountyPath[]; cities: Map<string, Path2D> }>(null);
  const drag = useRef<{ pointer: number; startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState(fullMapView);
  const [dragging, setDragging] = useState(false);
  const { width, height } = size;
  const baseScale = Math.max(0, Math.min((width - 36) / (east - west), (height - 36) / (south - north)));
  const scale = baseScale * mapZoomLevels[view.level];
  const maxX = (east - west) * (scale - baseScale) / 2;
  const maxY = (south - north) * (scale - baseScale) / 2;
  const panX = limitPan(view.x, maxX);
  const panY = limitPan(view.y, maxY);
  const offsetX = (width - (east + west) * scale) / 2 + panX;
  const offsetY = (height - (south + north) * scale) / 2 + panY;
  const active = preview ?? selected;
  const activeKind = active?.kind;
  const activeName = active?.name;

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const surface = canvas.current;
    const context = surface?.getContext("2d");
    if (!surface || !context || !scale) return;
    paths.current ??= {
      state: new Path2D(geography.state),
      counties: Object.entries(geography.counties).map(([name, path]) => ({
        area: { kind: "county", name },
        path: new Path2D(path),
      })),
      cities: new Map(Object.entries(cityBoundaries).map(([name, path]) => [name, new Path2D(path)])),
    };

    drawInViewport(surface, context, width, height, scale, offsetX, offsetY);
    context.lineJoin = "round";
    context.fillStyle = "#fcfdff";
    context.fill(paths.current.state, "evenodd");

    const populated = new Set(counties.filter(({ count }) => count > 0).map(({ name }) => name));
    context.fillStyle = "#e2f0e7";
    context.strokeStyle = "#b2cbba";
    context.lineWidth = .8 / scale;
    for (const { area, path } of paths.current.counties) {
      if (populated.has(area.name)) context.fill(path, "evenodd");
      context.stroke(path);
    }

    context.strokeStyle = "#638270";
    context.lineWidth = 1.15 / scale;
    context.stroke(paths.current.state);
  }, [counties, width, height, scale, offsetX, offsetY]);

  useEffect(() => {
    const surface = overlay.current;
    const context = surface?.getContext("2d");
    if (!surface || !context || !scale || !paths.current) return;
    const orange = getComputedStyle(surface).getPropertyValue("--orange").trim();
    drawInViewport(surface, context, width, height, scale, offsetX, offsetY);

    if (activeName) {
      const activePath = activeKind === "county"
        ? paths.current.counties.find(({ area }) => area.name === activeName)?.path
        : paths.current.cities.get(normalizedTeamKey(activeName));
      if (activePath) {
        context.fillStyle = orange;
        context.strokeStyle = orange;
        context.lineWidth = 1.35 / scale;
        context.globalAlpha = .2;
        context.fill(activePath, "evenodd");
        context.globalAlpha = 1;
        context.stroke(activePath);
      }
    }

    for (const { name, count } of cities) {
      const point = cityPoints[normalizedTeamKey(name)];
      if (!point || (!count && !featuredCities.includes(name))) continue;
      const highlighted = activeKind === "city" && activeName === name;
      context.beginPath();
      context.arc(point[0], point[1], (highlighted ? 4.4 : count ? 3.1 : 2.4) / scale, 0, 2 * Math.PI);
      context.fillStyle = highlighted ? orange : count ? "#134e2b" : "#708479";
      context.strokeStyle = "#fff";
      context.lineWidth = 1.4 / scale;
      context.fill();
      context.stroke();
    }
  }, [cities, width, height, scale, offsetX, offsetY, activeKind, activeName]);

  const positioned = scale ? cities.flatMap((city) => {
    const point = cityPoints[normalizedTeamKey(city.name)];
    return point ? [{ ...city, x: point[0] * scale + offsetX, y: point[1] * scale + offsetY }] : [];
  }) : [];
  const labels = placeCityLabels(positioned, width, height);

  function zoomBy(step: number) {
    const level = Math.max(0, Math.min(mapZoomLevels.length - 1, view.level + step));
    const zoom = mapZoomLevels[level];
    const ratio = zoom / mapZoomLevels[view.level];
    const addedScale = baseScale * (zoom - 1);
    setView({
      level,
      x: limitPan(panX * ratio, (east - west) * addedScale / 2),
      y: limitPan(panY * ratio, (south - north) * addedScale / 2),
    });
  }

  function panTo(x: number, y: number) {
    const nextX = limitPan(x, maxX);
    const nextY = limitPan(y, maxY);
    setView((current) => current.x === nextX && current.y === nextY ? current : { ...current, x: nextX, y: nextY });
  }

  function areaAt(event: MouseEvent<HTMLCanvasElement>) {
    const context = canvas.current?.getContext("2d");
    const geographyPaths = paths.current;
    if (!context || !geographyPaths || !scale) return null;

    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const pointX = (x - offsetX) / scale;
    const pointY = (y - offsetY) / scale;
    const pin = positioned.find((city) => Math.hypot(city.x - x, city.y - y) <= 6);
    if (pin) return { kind: "city", name: pin.name } satisfies MapArea;

    context.save();
    context.resetTransform();
    const city = cities.find(({ name }) => {
      const path = geographyPaths.cities.get(normalizedTeamKey(name));
      return path && context.isPointInPath(path, pointX, pointY, "evenodd");
    });
    const county = city ? undefined : geographyPaths.counties.find(({ path }) =>
      context.isPointInPath(path, pointX, pointY, "evenodd"),
    );
    context.restore();
    return city ? { kind: "city", name: city.name } satisfies MapArea : county?.area ?? null;
  }

  return (
    <div
      className="team-map"
      ref={frame}
      role="group"
      aria-label="Florida teams map"
      aria-describedby="team-map-help"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const pan = panKeys[event.key];
        if (event.key === "+" || event.key === "=") zoomBy(1);
        else if (event.key === "-") zoomBy(-1);
        else if (event.key === "0") setView(fullMapView);
        else if (pan && view.level) panTo(panX + pan[0], panY + pan[1]);
        else return;
        event.preventDefault();
      }}
    >
      <p className="sr-only" id="team-map-help">Use plus or minus to zoom. Use the arrow keys to pan a zoomed map, or zero to reset.</p>
      <p className="sr-only" role="status">Map zoom {mapZoomLevels[view.level] * 100}%</p>
      <canvas
        ref={canvas}
        aria-hidden="true"
        data-zoomed={view.level > 0}
        data-dragging={dragging}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          suppressClick.current = false;
          if (view.level) drag.current = { pointer: event.pointerId, startX: event.clientX, startY: event.clientY, x: panX, y: panY, moved: false };
        }}
        onPointerMove={(event) => {
          const gesture = drag.current;
          if (gesture?.pointer === event.pointerId) {
            const x = event.clientX - gesture.startX;
            const y = event.clientY - gesture.startY;
            if (!gesture.moved && Math.hypot(x, y) > 4) {
              gesture.moved = true;
              event.currentTarget.setPointerCapture(event.pointerId);
              setDragging(true);
            }
            if (gesture.moved) panTo(gesture.x + x, gesture.y + y);
            return;
          }
          if (event.pointerType === "touch") return;
          const area = areaAt(event);
          event.currentTarget.style.cursor = view.level ? "" : area ? "pointer" : "";
          if (area && (area.kind !== activeKind || area.name !== activeName)) onPreview(area);
        }}
        onPointerUp={() => {
          suppressClick.current = drag.current?.moved ?? false;
          drag.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
        onPointerLeave={() => {
          if (!drag.current?.moved) drag.current = null;
        }}
        onClick={(event) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          const area = areaAt(event);
          if (area) onSelect(area);
        }}
      />
      <canvas className="team-map-overlay" ref={overlay} aria-hidden="true" />
      <span className="team-map-brand">
        <Image
          src="/brand/florida-rugby-map.png"
          alt=""
          width={1344}
          height={756}
          sizes="(max-width: 480px) 100px, (max-width: 730px) 170px, 220px"
        />
      </span>
      {labels.map(({ name, count, left, top, width }) => {
        const area = { kind: "city", name } satisfies MapArea;
        return (
          <button
            key={name}
            className="team-map-marker"
            type="button"
            aria-label={`${name} · ${count} ${count === 1 ? "team" : "teams"}`}
            aria-controls="team-location-preview"
            aria-pressed={selected?.kind === "city" && selected.name === name}
            data-active={activeKind === "city" && activeName === name}
            style={{ left, top, width }}
            onMouseEnter={() => onPreview(area)}
            onFocus={() => onPreview(area)}
            onClick={() => onSelect(area)}
          >{name}</button>
        );
      })}
      <div className="team-map-zoom" role="group" aria-label="Map zoom">
        <button type="button" aria-label="Zoom in" disabled={view.level === mapZoomLevels.length - 1} onClick={() => zoomBy(1)}>+</button>
        <button type="button" aria-label="Zoom out" disabled={view.level === 0} onClick={() => zoomBy(-1)}>−</button>
        <button type="button" aria-label="Reset map view" disabled={view.level === 0} onClick={() => setView(fullMapView)}>↺</button>
      </div>
    </div>
  );
}

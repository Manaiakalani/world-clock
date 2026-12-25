"use client";

import { useState, useRef, useCallback, useEffect, memo } from "react";
import { Region } from "@/data/regions";
import { RegionCard } from "./region-card";
import type { WeatherData } from "@/lib/weather";
import { ArrowDown, ArrowUp } from "lucide-react";

interface RegionListProps {
  regions: Region[];
  now: Date;
  activeRegionId: string | null;
  onRegionClick: (regionId: string) => void;
  weather?: Record<string, WeatherData>;
  is24h?: boolean;
  localTimezone?: string;
  customOrder?: boolean;
  onReorder?: (fromIndex: number, toIndex: number) => void;
  devMode?: boolean;
}

export const RegionList = memo(function RegionList({
  regions,
  now,
  activeRegionId,
  onRegionClick,
  weather,
  is24h,
  localTimezone,
  customOrder,
  onReorder,
  devMode,
}: RegionListProps) {
  // Use refs for drag indices — state updates are async and won't flush before dragEnd fires
  const dragIndexRef = useRef<number | null>(null);
  const overIndexRef = useRef<number | null>(null);
  const dragNodeRef = useRef<HTMLDivElement | null>(null);
  // Mirror dragIndex in state for the drop-indicator render — refs can't be
  // read during render. Only the drag handlers consult the ref version.
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  // State only for visual drop indicator
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pendingFocus, setPendingFocus] = useState<{
    regionId: string;
    direction: "up" | "down";
  } | null>(null);

  // After a keyboard reorder, keep focus on the moved region. When the button
  // that was pressed becomes disabled at the list edge, move focus to the
  // opposite arrow so keyboard users do not lose their place.
  useEffect(() => {
    if (!pendingFocus) return;
    const newIndex = regions.findIndex((r) => r.id === pendingFocus.regionId);
    if (newIndex < 0) {
      setPendingFocus(null);
      return;
    }
    let target = pendingFocus.direction;
    if (target === "up" && newIndex === 0) target = "down";
    if (target === "down" && newIndex === regions.length - 1) target = "up";
    const button = buttonRefs.current[`${pendingFocus.regionId}-${target}`];
    if (button && !button.disabled) button.focus();
    setPendingFocus(null);
  }, [regions, pendingFocus]);

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    dragIndexRef.current = index;
    dragNodeRef.current = e.currentTarget as HTMLDivElement;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
    requestAnimationFrame(() => {
      if (dragNodeRef.current) dragNodeRef.current.style.opacity = "0.5";
      setIsDragging(true);
      setDragIndex(index);
    });
  }, []);

  const handleDragEnd = useCallback(() => {
    if (dragNodeRef.current) dragNodeRef.current.style.opacity = "1";
    const from = dragIndexRef.current;
    const to = overIndexRef.current;
    if (from !== null && to !== null && from !== to) {
      onReorder?.(from, to);
      const city = regions[from]?.city;
      if (city) setAnnouncement(`${city} moved to position ${to + 1} of ${regions.length}`);
    }
    dragIndexRef.current = null;
    overIndexRef.current = null;
    dragNodeRef.current = null;
    setDropTarget(null);
    setIsDragging(false);
    setDragIndex(null);
  }, [onReorder, regions]);

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    overIndexRef.current = index;
    setDropTarget(index);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleMove = useCallback((fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= regions.length) return;
    const moved = regions[fromIndex];
    onReorder?.(fromIndex, toIndex);
    setAnnouncement(`${moved.city} moved to position ${toIndex + 1} of ${regions.length}`);
    setPendingFocus({
      regionId: moved.id,
      direction: toIndex < fromIndex ? "up" : "down",
    });
  }, [onReorder, regions]);

  return (
    <div className="flex flex-col gap-2">
      {customOrder && (
        <p id="region-reorder-instructions" className="px-1 text-xs text-muted-foreground">
          Drag regions or use the arrow buttons to reorder.
        </p>
      )}
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
      {regions.map((region, index) => (
        <div
          key={region.id}
          className={`region-card-enter ${
            dropTarget === index && isDragging && dragIndex !== index
              ? "border-t-2 border-primary/50"
              : ""
          }`}
          style={{ animationDelay: `${index * 40}ms` }}
          draggable={!!customOrder}
          onDragStart={(e) => handleDragStart(e, index)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => handleDragOver(e, index)}
          onDrop={handleDrop}
        >
          <div className="flex items-center gap-1">
            {customOrder && (
              <div className="flex w-11 shrink-0 flex-col items-center justify-center" aria-label={`Reorder ${region.city}`}>
                <button
                  type="button"
                  ref={(el) => {
                    buttonRefs.current[`${region.id}-up`] = el;
                  }}
                  onClick={() => handleMove(index, index - 1)}
                  disabled={index === 0}
                  aria-label={`Move ${region.city} up`}
                  aria-describedby="region-reorder-instructions"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  ref={(el) => {
                    buttonRefs.current[`${region.id}-down`] = el;
                  }}
                  onClick={() => handleMove(index, index + 1)}
                  disabled={index === regions.length - 1}
                  aria-label={`Move ${region.city} down`}
                  aria-describedby="region-reorder-instructions"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <RegionCard
                region={region}
                now={now}
                onClick={onRegionClick}
                isActive={activeRegionId === region.id}
                weather={weather?.[region.id]}
                is24h={is24h}
                isLocal={region.timezone === localTimezone}
                localTimezone={localTimezone}
                devMode={devMode}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
});

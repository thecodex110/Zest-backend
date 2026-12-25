"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  closestCorners,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { motion } from "motion/react";
import type { Deal, PipelineStage } from "@/types";
import { DealCard } from "./deal-card";
import { Button } from "@/components/ui/button";
import { NumberTicker } from "@/components/ui/number-ticker";
import { computeStageStats } from "@/lib/pipelines/board-helpers";
import { SPRING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/currency";
import { useTranslations } from "next-intl";

interface PipelineBoardProps {
  stages: PipelineStage[];
  deals: Deal[];
  onDealMoved: (dealId: string, newStageId: string) => void;
  onAddDeal: (stageId: string) => void;
  onEditDeal: (deal: Deal) => void;
}

export function PipelineBoard({
  stages,
  deals,
  onDealMoved,
  onAddDeal,
  onEditDeal,
}: PipelineBoardProps) {
  const t = useTranslations("Pipelines.board");
  const { defaultCurrency } = useAuth();
  const reducedMotion = useReducedMotion();
  const instructionsId = useId();
  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [overStageId, setOverStageId] = useState<string | null>(null);
  const [recentlyMovedDealId, setRecentlyMovedDealId] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const [nowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const sortedStages = useMemo(
    () => [...stages].sort((a, b) => a.position - b.position),
    [stages],
  );

  const stageStats = useMemo(
    () => computeStageStats(sortedStages, deals),
    [sortedStages, deals],
  );

  const dealsByStage = useMemo(() => {
    const map = new Map<string, Deal[]>();
    for (const stage of sortedStages) map.set(stage.id, []);
    for (const deal of deals) {
      const bucket = map.get(deal.stage_id);
      if (bucket) bucket.push(deal);
    }
    return map;
  }, [sortedStages, deals]);

  const sensors = useSensors(
    // 5px activation distance avoids clicks being interpreted as drags.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    // Keyboard drag support: focus a card, Space to pick up, arrows to move,
    // Space to drop, Escape to cancel.
    useSensor(KeyboardSensor),
  );

  const activeDeal = activeDealId
    ? deals.find((d) => d.id === activeDealId) ?? null
    : null;

  const dealTitleFor = (id: string | number) =>
    deals.find((d) => d.id === String(id))?.title ?? "";
  const stageNameFor = (id: string | number | undefined) =>
    id ? sortedStages.find((s) => s.id === String(id))?.name ?? "" : "";

  function handleDragStart(event: DragStartEvent) {
    setActiveDealId(String(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    const targetId = event.over ? String(event.over.id) : null;
    setOverStageId(
      targetId && sortedStages.some((s) => s.id === targetId) ? targetId : null,
    );
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDealId(null);
    setOverStageId(null);
    const { active, over } = event;
    if (!over) return;
    const dealId = String(active.id);
    const targetStageId = String(over.id);

    const deal = deals.find((d) => d.id === dealId);
    if (!deal || deal.stage_id === targetStageId) return;
    if (!sortedStages.some((s) => s.id === targetStageId)) return;

    setRecentlyMovedDealId(dealId);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setRecentlyMovedDealId((curr) => (curr === dealId ? null : curr));
    }, 320);

    onDealMoved(dealId, targetStageId);
  }

  function handleDragCancel() {
    setActiveDealId(null);
    setOverStageId(null);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
      accessibility={{
        screenReaderInstructions: { draggable: t("dragInstructions") },
        announcements: {
          onDragStart({ active }) {
            return t("pickedUpAnnouncement", { deal: dealTitleFor(active.id) });
          },
          onDragOver({ active, over }) {
            if (!over) return;
            const stageName = stageNameFor(over.id);
            if (!stageName) return;
            return t("movedOverAnnouncement", {
              deal: dealTitleFor(active.id),
              stage: stageName,
            });
          },
          onDragEnd({ active, over }) {
            if (!over) return t("cancelledAnnouncement");
            const stageName = stageNameFor(over.id);
            if (!stageName) return t("cancelledAnnouncement");
            return t("droppedAnnouncement", {
              deal: dealTitleFor(active.id),
              stage: stageName,
            });
          },
          onDragCancel() {
            return t("cancelledAnnouncement");
          },
        },
      }}
    >
      <p id={instructionsId} className="sr-only">
        {t("dragInstructions")}
      </p>
      {/* snap-x + snap-mandatory on mobile so swipes land the next
          stage cleanly at the viewport edge instead of mid-column.
          Desktop columns stay a consistent 300px wide for smooth multi-stage scrolling. */}
      <div className="pipeline-scroll flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-4 lg:snap-none">
        {sortedStages.map((stage) => {
          const stageDeals = dealsByStage.get(stage.id) ?? [];
          const stats = stageStats[stage.id] ?? { count: 0, totalValue: 0 };
          return (
            <StageColumn
              key={stage.id}
              stage={stage}
              deals={stageDeals}
              dealCount={stats.count}
              totalValue={stats.totalValue}
              currency={defaultCurrency}
              isDropTarget={overStageId === stage.id}
              activeDealId={activeDealId}
              recentlyMovedDealId={recentlyMovedDealId}
              nowMs={nowMs}
              instructionsId={instructionsId}
              reducedMotion={reducedMotion}
              onAddDeal={onAddDeal}
              onEditDeal={onEditDeal}
            />
          );
        })}
      </div>

      <DragOverlay
        dropAnimation={{
          duration: 220,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {activeDeal ? (
          <div>
            <DealCard
              deal={activeDeal}
              stage={
                sortedStages.find((s) => s.id === activeDeal.stage_id) ?? null
              }
              onEdit={() => {}}
              isOverlay
              nowMs={nowMs}
            />
          </div>
        ) : null}
      </DragOverlay>

      <style jsx>{`
        .pipeline-scroll {
          scroll-behavior: smooth;
        }
        /* On touch devices the peek/snap layout already signals there's
           more to swipe, so the scrollbar is hidden for a clean look.
           On desktop (mouse) the board can overflow with many stages
           and there is no peek hint, so keep a thin, themed scrollbar
           visible to make the overflow discoverable and usable. */
        @media (hover: none), (pointer: coarse) {
          .pipeline-scroll::-webkit-scrollbar {
            height: 0;
            display: none;
          }
          .pipeline-scroll {
            scrollbar-width: none;
          }
        }
        @media (hover: hover) and (pointer: fine) {
          .pipeline-scroll {
            scrollbar-width: thin;
            scrollbar-color: var(--border) transparent;
          }
          .pipeline-scroll::-webkit-scrollbar {
            height: 8px;
          }
          .pipeline-scroll::-webkit-scrollbar-track {
            background: transparent;
          }
          .pipeline-scroll::-webkit-scrollbar-thumb {
            background-color: var(--border);
            border-radius: 9999px;
          }
          .pipeline-scroll::-webkit-scrollbar-thumb:hover {
            background-color: var(--muted-foreground);
          }
        }
      `}</style>
    </DndContext>
  );
}

function StageColumn({
  stage,
  deals,
  dealCount,
  totalValue,
  currency,
  isDropTarget,
  activeDealId,
  recentlyMovedDealId,
  nowMs,
  instructionsId,
  reducedMotion,
  onAddDeal,
  onEditDeal,
}: {
  stage: PipelineStage;
  deals: Deal[];
  dealCount: number;
  totalValue: number;
  currency: string;
  isDropTarget: boolean;
  activeDealId: string | null;
  recentlyMovedDealId: string | null;
  nowMs: number;
  instructionsId: string;
  reducedMotion: boolean;
  onAddDeal: (stageId: string) => void;
  onEditDeal: (deal: Deal) => void;
}) {
  const t = useTranslations("Pipelines.board");
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const highlighted = isOver || isDropTarget;

  return (
    // 300px desktop width columns; 85vw snap-start on mobile for horizontal swipe peek.
    <section
      aria-label={t("regionLabel", { stage: stage.name })}
      className={cn(
        "flex w-[85vw] shrink-0 snap-start flex-col rounded-[10px] border bg-surface p-3.5 shadow-soft-1 transition-colors sm:w-[300px] lg:snap-none",
        highlighted ? "border-primary/45 bg-primary-soft/35" : "border-border",
      )}
    >
      {/* 3px colored top border — sits above the column's padding */}
      <div
        className="-mx-3.5 -mt-3.5 h-[3px] rounded-t-[10px]"
        style={{ backgroundColor: stage.color }}
      />
      <div className="flex items-center justify-between gap-2 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: stage.color }}
          />
          <h3 className="truncate text-sm font-semibold tracking-[-0.01em] text-foreground">
            {stage.name}
          </h3>
          <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-text-secondary">
            <NumberTicker value={dealCount} duration={0.25} />
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddDeal(stage.id)}
          aria-label={`${t("addDeal")} (${stage.name})`}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-[6px] text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-7"
        >
          <Plus className="size-4" strokeWidth={1.5} />
        </button>
      </div>
      <p className="mt-0.5 pl-4 text-xs font-medium tabular-nums text-text-secondary">
        <NumberTicker
          value={totalValue}
          duration={0.4}
          format={(v) => formatCurrency(v, currency)}
        />
      </p>

      <div
        ref={setNodeRef}
        className={cn(
          "mt-3 flex min-h-32 flex-1 flex-col gap-2 rounded-[8px] transition-colors",
          highlighted && "bg-primary-soft/45 p-1 -m-1",
        )}
      >
        {deals.length === 0 ? (
          <div
            className={cn(
              "flex flex-1 items-center justify-center rounded-[8px] border-2 border-dashed py-10 text-xs transition-colors",
              highlighted
                ? "border-primary/60 bg-primary-soft/50 text-primary"
                : "border-border text-text-secondary",
            )}
          >
            {t("dropDealHere")}
          </div>
        ) : (
          <>
            {deals.map((deal) => (
              <DraggableDealCard
                key={deal.id}
                deal={deal}
                stage={stage}
                justMoved={recentlyMovedDealId === deal.id}
                nowMs={nowMs}
                instructionsId={instructionsId}
                onEdit={onEditDeal}
              />
            ))}
            {highlighted && activeDealId && !deals.some((d) => d.id === activeDealId) && (
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, scaleY: 0.7 }}
                animate={{ opacity: 1, scaleY: 1 }}
                transition={reducedMotion ? { duration: 0 } : SPRING.snappy}
                className="h-16 origin-top rounded-[10px] border-2 border-dashed border-primary/50 bg-primary-soft/50"
              />
            )}
          </>
        )}
      </div>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => onAddDeal(stage.id)}
        className="mt-3 min-h-[40px] w-full justify-start border border-dashed border-border bg-transparent text-text-secondary hover:border-primary/35 hover:bg-surface-muted hover:text-foreground sm:min-h-8"
      >
        <Plus className="mr-1 size-3.5" strokeWidth={1.5} />
        {t("addDeal")}
      </Button>
    </section>
  );
}

function DraggableDealCard({
  deal,
  stage,
  justMoved,
  nowMs,
  instructionsId,
  onEdit,
}: {
  deal: Deal;
  stage: PipelineStage;
  justMoved: boolean;
  nowMs: number;
  instructionsId: string;
  onEdit: (deal: Deal) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: deal.id,
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      aria-describedby={instructionsId}
      style={{ opacity: isDragging ? 0.3 : 1, touchAction: "none" }}
      className="rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <DealCard
        deal={deal}
        stage={stage}
        justMoved={justMoved}
        nowMs={nowMs}
        onEdit={onEdit}
      />
    </div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import { useOptimizer } from "./optimizer/use-optimizer";
import { Header } from "./optimizer/header";
import { Footer } from "./optimizer/footer";
import { DropZone } from "./optimizer/drop-zone";
import { SettingsPanel } from "./optimizer/settings-panel";
import { ProgressPanel } from "./optimizer/progress-panel";
import { DownloadsPanel } from "./optimizer/downloads-panel";
import { IssuesPanel } from "./optimizer/issues-panel";
import { GLSLHills } from "./ui/glsl-hills";

import type { ProcessingMetrics, ProcessingPhase } from "@/lib/types";

// Helper to compute progress outside the hook if needed, 
// but we'll include it in the hook return for convenience.
function computeProgress(metrics: ProcessingMetrics, phase: ProcessingPhase) {
  if (phase === "reading") {
    return metrics.bytesRead > 0 && metrics.originalBytes > 0
      ? Math.min(100, (metrics.bytesRead / metrics.originalBytes) * 100)
      : 0;
  }
  if (!metrics.totalFiles) return 0;
  if (phase === "packaging") return 96;
  if (phase === "finished")  return 100;
  return Math.min(95, (metrics.processedFiles / metrics.totalFiles) * 100);
}

export function OptimizerApp() {
  const [reduceMotion, setReduceMotion] = useState(false);
  const autoStartKeyRef = useRef<string | null>(null);
  const {
    inputFiles,
    settings,
    setSettings,
    phase,
    metrics,
    issues,
    currentTask,
    downloads,
    dragActive,
    setDragActive,
    validation,
    isRunning,
    selectFiles,
    cancelProcessing,
    runOptimization,
  } = useOptimizer();

  const progress = computeProgress(metrics, phase);
  const canOptimize = !!(validation?.metrics.supportedImages) && !isRunning && phase !== "reading";

  useEffect(() => {
    if (!settings.autoMode) return;
    if (phase !== "validated") return;
    if (!validation?.metrics.supportedImages) return;
    if (isRunning) return;

    const totalSize = inputFiles.reduce((acc, f) => acc + f.size, 0);
    const key = `${inputFiles.length}:${totalSize}:${validation.metrics.supportedImages}`;
    if (autoStartKeyRef.current === key) return;
    autoStartKeyRef.current = key;

    runOptimization();
  }, [isRunning, phase, runOptimization, inputFiles, settings.autoMode, validation]);

  useEffect(() => {
    if (phase === "idle" || phase === "reading" || phase === "error") {
      autoStartKeyRef.current = null;
    }
  }, [phase]);

  return (
    <main className="relative min-h-screen">
      <GLSLHills isPaused={reduceMotion} />

      {/* Collapsible Animation Toggle */}
      <div className="group fixed top-6 right-6 z-50 flex items-center gap-0 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 backdrop-blur-md shadow-sm transition-all duration-300 hover:gap-3 hover:px-4">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--ink-muted)] transition-colors group-hover:text-[var(--accent)]">
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="flex max-w-0 items-center gap-3 opacity-0 transition-all duration-300 group-hover:max-w-[120px] group-hover:opacity-100">
          <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-widest text-[var(--ink-muted)]">
            Movimiento
          </span>
          <button
            onClick={() => setReduceMotion(!reduceMotion)}
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${!reduceMotion ? 'bg-[var(--accent)]' : 'bg-[var(--surface-muted)]'}`}
          >
            <div className={`absolute top-1 h-3 w-3 rounded-full bg-white transition-all ${!reduceMotion ? 'right-1' : 'left-1'}`} />
          </button>
        </div>
      </div>

      <div className="relative mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">
        <Header />

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* Left panel */}
          <div className="flex min-w-0 flex-col gap-5">
            <DropZone
              inputFiles={inputFiles}
              dragActive={dragActive}
              setDragActive={setDragActive}
              onFilesSelect={selectFiles}
              phase={phase}
              currentTask={currentTask}
            />

            <SettingsPanel
              settings={settings}
              setSettings={setSettings}
              isRunning={isRunning}
              disabled={phase === "reading" || phase === "processing"}
            />
          </div>

          {/* Right panel */}
          <aside className="flex min-w-0 flex-col gap-5">
            <ProgressPanel
              metrics={metrics}
              phase={phase}
              progress={progress}
              isRunning={isRunning}
              canOptimize={canOptimize}
              onOptimize={runOptimization}
              onCancel={cancelProcessing}
            />

            <DownloadsPanel downloads={downloads} />

            <IssuesPanel issues={issues} />
          </aside>
        </div>

        <Footer />
      </div>
    </main>
  );
}

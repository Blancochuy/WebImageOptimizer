"use client";

import { useOptimizer } from "./optimizer/use-optimizer";
import { Header } from "./optimizer/header";
import { Footer } from "./optimizer/footer";
import { DropZone } from "./optimizer/drop-zone";
import { SettingsPanel } from "./optimizer/settings-panel";
import { ProgressPanel } from "./optimizer/progress-panel";
import { DownloadsPanel } from "./optimizer/downloads-panel";
import { IssuesPanel } from "./optimizer/issues-panel";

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
  const {
    selectedFile,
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
    selectFile,
    cancelProcessing,
    runOptimization,
  } = useOptimizer();

  const progress = computeProgress(metrics, phase);
  const canOptimize = !!(validation?.metrics.supportedImages) && !isRunning && phase !== "reading";

  return (
    <main className="relative min-h-[100dvh] overflow-hidden">
      {/* Background texture */}
      <div className="pointer-events-none fixed inset-0 fine-grid opacity-[0.6]" />

      <div className="relative mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">
        <Header />

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* Left panel */}
          <div className="flex min-w-0 flex-col gap-5">
            <DropZone
              selectedFile={selectedFile}
              dragActive={dragActive}
              setDragActive={setDragActive}
              onFileSelect={selectFile}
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

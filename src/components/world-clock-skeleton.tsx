import { AuroraBackground } from "@/components/aurora-background";
import { Header } from "@/components/header";

interface WorldClockSkeletonProps {
  now: Date;
  hour: number;
  minuteFraction: number;
  dark: boolean;
}

/** Matches the hydrated app shell while saved preferences are being read. */
export function WorldClockSkeleton({ now, hour, minuteFraction, dark }: WorldClockSkeletonProps) {
  return (
    <div className="app-viewport relative h-screen overflow-hidden" aria-busy="true">
      <div className="absolute inset-0">
        <AuroraBackground hour={hour} minuteFraction={minuteFraction} dark={dark} />
      </div>
      <div className="absolute inset-0 bg-background/10 dark:bg-background/20" />

      <div className="relative z-10 flex h-full flex-col">
        <Header now={now} />
        <main
          id="main-content"
          className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-20 sm:px-6 md:flex-row lg:gap-6 lg:px-8 xl:pb-3"
        >
          <div className="hidden min-h-0 flex-1 items-center justify-center md:flex" aria-hidden="true">
            <div className="aspect-square w-full max-w-[320px] animate-pulse rounded-full bg-background/20 lg:max-w-[680px]" />
          </div>

          <section className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden md:w-[340px] md:flex-initial md:shrink-0 lg:w-[420px] xl:w-[460px]" aria-label="Loading regions">
            <div className="flex shrink-0 items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">Regions</h2>
              <div className="h-8 w-24 animate-pulse rounded-lg bg-background/30" aria-hidden="true" />
            </div>
            <div className="mx-auto aspect-square w-full max-w-[min(160px,30dvh)] shrink-0 animate-pulse rounded-full bg-background/25 sm:max-w-[220px] xl:max-w-[200px]" aria-hidden="true" />
            <div className="flex min-h-0 flex-col gap-2 overflow-hidden" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="flex h-[68px] shrink-0 animate-pulse items-center gap-3 rounded-2xl border border-border/60 bg-card/35 px-4">
                  <div className="h-6 w-6 rounded-full bg-muted/50" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-2/5 rounded bg-muted/50" />
                    <div className="h-2.5 w-3/5 rounded bg-muted/40" />
                  </div>
                  <div className="h-4 w-16 rounded bg-muted/50" />
                </div>
              ))}
            </div>
            <p role="status" className="sr-only">Loading your saved regions…</p>
          </section>
        </main>
      </div>
    </div>
  );
}

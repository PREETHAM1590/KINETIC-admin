import { useEffect, useRef } from "react";

export interface PerformanceMetrics {
  renderTime: number;
  dataFetchTime: number;
  ttb: number;
  ttfcp: number;
}

export function usePerformanceMonitoring(componentName: string) {
  const renderStartRef = useRef<number>(Date.now());

  useEffect(() => {
    const renderTime = Date.now() - renderStartRef.current;
    console.log(`[PERF] ${componentName} render took ${renderTime}ms`);

    if (renderTime > 16) {
      console.warn(`[WARN] ${componentName} frame dropped (${renderTime}ms > 16ms)`);
    }
  }, [componentName]);

  return {
    recordFetch: (duration: number) => {
      console.log(`[PERF] ${componentName} data fetch: ${duration}ms`);
    },
  };
}

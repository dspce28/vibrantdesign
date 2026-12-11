"use client";
import { Component, type ReactNode } from "react";

/**
 * Keeps one misbehaving section from taking the whole page down: if `children`
 * throw while rendering, `fallback` is shown instead. Adding ?debug to the
 * address shows the error text on screen so it can be reported.
 */
export default class SafeSection extends Component<{ fallback?: ReactNode; onError?: () => void; children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? `${e.name}: ${e.message}\n${e.stack ?? ""}` : String(e) };
  }
  componentDidCatch(e: unknown) {
    console.error("[SafeSection]", e);
    document.documentElement.style.overflow = "";
    this.props.onError?.();
  }
  render() {
    if (this.state.error === null) return this.props.children;
    const debug = typeof window !== "undefined" && window.location.search.includes("debug");
    return (
      <>
        {this.props.fallback ?? null}
        {debug && (
          <pre className="fixed inset-x-2 bottom-2 z-[300] max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg bg-black p-4 text-left text-[12px] leading-snug text-white">
            {this.state.error.slice(0, 1800)}
          </pre>
        )}
      </>
    );
  }
}

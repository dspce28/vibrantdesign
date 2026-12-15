import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GestureShell from "@/components/gesture/GestureShell";

export const metadata: Metadata = {
  title: "Touch-free mode",
  description: "Browse the Vibrant Designs website with hand gestures.",
  robots: { index: false, follow: false },
};

/** Only on builds made with NEXT_PUBLIC_GESTURES=1 (the gesture-controlled copy). */
export default function GesturePage() {
  if (process.env.NEXT_PUBLIC_GESTURES !== "1") notFound();
  return <GestureShell />;
}

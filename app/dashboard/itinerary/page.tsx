"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import TravelPlanner from "@/components/pages/TravelPlanner";

function ItineraryContent() {
  const searchParams = useSearchParams();
  const prompt = searchParams.get("prompt");

  // This page creates a new itinerary
  return (
    <TravelPlanner itineraryId="new" initialPrompt={prompt || undefined} />
  );
}

export default function ItineraryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          Loading...
        </div>
      }
    >
      <ItineraryContent />
    </Suspense>
  );
}

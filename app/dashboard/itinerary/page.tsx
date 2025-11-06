"use client";
import { useSearchParams } from "next/navigation";
import TravelPlanner from "@/components/pages/TravelPlanner";

export default function ItineraryPage() {
  const searchParams = useSearchParams();
  const prompt = searchParams.get('prompt');

  // This page creates a new itinerary
  return <TravelPlanner itineraryId="new" initialPrompt={prompt || undefined} />;
}

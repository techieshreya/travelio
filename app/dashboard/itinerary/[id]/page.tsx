"use client";
import { useParams, useSearchParams } from "next/navigation";
import TravelPlanner from "@/components/pages/TravelPlanner";

export default function ItineraryPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const itineraryId = params.id as string;
  const prompt = searchParams.get('prompt');

  return <TravelPlanner itineraryId={itineraryId} initialPrompt={prompt || undefined} />;
}

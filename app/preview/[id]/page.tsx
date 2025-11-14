"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import TravelPlanner from "@/components/pages/TravelPlanner";

export default function PreviewPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [shareData, setShareData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchShareData = async () => {
      try {
        const response = await fetch(`/api/share/${id}`);
        if (!response.ok) {
          if (response.status === 404) {
            setError("This share link does not exist or has been removed.");
          } else {
            setError("Failed to load shared itinerary.");
          }
          setLoading(false);
          return;
        }

        const data = await response.json();
        setShareData(data.share);
        setLoading(false);
      } catch (err) {
        console.error("Error fetching share:", err);
        setError("Failed to load shared itinerary.");
        setLoading(false);
      }
    };

    if (id) {
      fetchShareData();
    }
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading shared itinerary...</p>
        </div>
      </div>
    );
  }

  if (error || !shareData) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="text-center max-w-md">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-16 w-16 text-muted-foreground mx-auto mb-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Oops! Something went wrong
          </h1>
          <p className="text-muted-foreground mb-6">
            {error || "The shared itinerary could not be found."}
          </p>
          <button
            onClick={() => router.push("/")}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-full hover:bg-primary/90 transition-colors"
          >
            Go to Homepage
          </button>
        </div>
      </div>
    );
  }

  return (
    <TravelPlanner
      itineraryId="preview"
      previewMode={true}
      shareData={{
        title: shareData.title,
        destination: shareData.destination,
        days: shareData.days,
        messages: shareData.messages,
        mapLocation: shareData.mapLocation,
      }}
    />
  );
}

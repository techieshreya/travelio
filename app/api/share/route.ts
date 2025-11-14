import { auth } from "@/lib/auth";
import { db } from "@/db";
import { share, itinerary } from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { randomBytes } from "crypto";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { itineraryId } = body;

    if (!itineraryId) {
      return Response.json(
        { error: "Itinerary ID is required" },
        { status: 400 }
      );
    }

    // Fetch the original itinerary
    const originalItinerary = await db
      .select()
      .from(itinerary)
      .where(eq(itinerary.id, itineraryId))
      .limit(1);

    if (originalItinerary.length === 0) {
      return Response.json({ error: "Itinerary not found" }, { status: 404 });
    }

    const itineraryData = originalItinerary[0];

    // Check if user owns this itinerary
    if (itineraryData.userId !== session.user.id) {
      return Response.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Generate a unique share ID
    const shareId = randomBytes(16).toString("hex");

    // Create share record with copied data
    const newShare = await db
      .insert(share)
      .values({
        id: shareId,
        itineraryId: itineraryData.id,
        userId: session.user.id,
        title: itineraryData.title,
        destination: itineraryData.destination,
        days: itineraryData.days,
        messages: itineraryData.messages,
        mapLocation: itineraryData.mapLocation,
      })
      .returning();

    return Response.json({
      share: newShare[0],
      shareUrl: `/preview/${shareId}`,
    });
  } catch (error) {
    console.error("Error creating share:", error);
    return Response.json(
      { error: "Failed to create share" },
      { status: 500 }
    );
  }
}

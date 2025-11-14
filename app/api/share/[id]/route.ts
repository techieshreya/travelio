import { db } from "@/db";
import { share } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return Response.json({ error: "Share ID is required" }, { status: 400 });
    }

    // Fetch the shared itinerary
    const sharedItinerary = await db
      .select()
      .from(share)
      .where(eq(share.id, id))
      .limit(1);

    if (sharedItinerary.length === 0) {
      return Response.json({ error: "Share not found" }, { status: 404 });
    }

    return Response.json({ share: sharedItinerary[0] });
  } catch (error) {
    console.error("Error fetching share:", error);
    return Response.json({ error: "Failed to fetch share" }, { status: 500 });
  }
}

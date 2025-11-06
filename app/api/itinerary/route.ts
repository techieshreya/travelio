import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { itinerary } from "@/db/schema";
import { auth } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";

// GET /api/itinerary - Get all itineraries for the current user
export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const itineraries = await db
      .select()
      .from(itinerary)
      .where(eq(itinerary.userId, session.user.id))
      .orderBy(desc(itinerary.updatedAt));

    return NextResponse.json({ itineraries });
  } catch (error) {
    console.error("Error fetching itineraries:", error);
    return NextResponse.json(
      { error: "Failed to fetch itineraries" },
      { status: 500 },
    );
  }
}

// POST /api/itinerary - Create a new itinerary
export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { title, destination, days, mapLocation, messages } = body;

    if (!title || !days) {
      return NextResponse.json(
        { error: "Title and days are required" },
        { status: 400 },
      );
    }

    const [newItinerary] = await db
      .insert(itinerary)
      .values({
        userId: session.user.id,
        title,
        destination: destination || null,
        days,
        messages: messages || null,
        mapLocation: mapLocation || null,
      })
      .returning();

    return NextResponse.json({ itinerary: newItinerary }, { status: 201 });
  } catch (error) {
    console.error("Error creating itinerary:", error);
    return NextResponse.json(
      { error: "Failed to create itinerary" },
      { status: 500 },
    );
  }
}

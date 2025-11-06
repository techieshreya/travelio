import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { itinerary } from "@/db/schema";
import { auth } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

// GET /api/itinerary/[id] - Get a specific itinerary
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const itineraryId = parseInt(id);

    if (isNaN(itineraryId)) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const [result] = await db
      .select()
      .from(itinerary)
      .where(
        and(
          eq(itinerary.id, itineraryId),
          eq(itinerary.userId, session.user.id),
        ),
      );

    if (!result) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ itinerary: result });
  } catch (error) {
    console.error("Error fetching itinerary:", error);
    return NextResponse.json(
      { error: "Failed to fetch itinerary" },
      { status: 500 },
    );
  }
}

// PUT /api/itinerary/[id] - Update an itinerary
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const itineraryId = parseInt(id);

    if (isNaN(itineraryId)) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const body = await request.json();
    const { title, destination, days, mapLocation, messages } = body;

    // Check if itinerary exists and belongs to user
    const [existing] = await db
      .select()
      .from(itinerary)
      .where(
        and(
          eq(itinerary.id, itineraryId),
          eq(itinerary.userId, session.user.id),
        ),
      );

    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const [updated] = await db
      .update(itinerary)
      .set({
        title: title ?? existing.title,
        destination: destination ?? existing.destination,
        days: days ?? existing.days,
        messages: messages !== undefined ? messages : existing.messages,
        mapLocation: mapLocation ?? existing.mapLocation,
        updatedAt: new Date(),
      })
      .where(eq(itinerary.id, itineraryId))
      .returning();

    return NextResponse.json({ itinerary: updated });
  } catch (error) {
    console.error("Error updating itinerary:", error);
    return NextResponse.json(
      { error: "Failed to update itinerary" },
      { status: 500 },
    );
  }
}

// DELETE /api/itinerary/[id] - Delete an itinerary
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const itineraryId = parseInt(id);

    if (isNaN(itineraryId)) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const [deleted] = await db
      .delete(itinerary)
      .where(
        and(
          eq(itinerary.id, itineraryId),
          eq(itinerary.userId, session.user.id),
        ),
      )
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting itinerary:", error);
    return NextResponse.json(
      { error: "Failed to delete itinerary" },
      { status: 500 },
    );
  }
}

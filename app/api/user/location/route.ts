import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/drizzle";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { eq } from "drizzle-orm";

// GET /api/user/location - Get current user's location
export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [currentUser] = await db
      .select({
        latitude: user.latitude,
        longitude: user.longitude,
        locationName: user.locationName,
        locationUpdatedAt: user.locationUpdatedAt,
      })
      .from(user)
      .where(eq(user.id, session.user.id));

    if (!currentUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ location: currentUser });
  } catch (error) {
    console.error("Error fetching user location:", error);
    return NextResponse.json(
      { error: "Failed to fetch location" },
      { status: 500 },
    );
  }
}

// POST /api/user/location - Update current user's location
export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { latitude, longitude, locationName } = body;

    if (!latitude || !longitude) {
      return NextResponse.json(
        { error: "Latitude and longitude are required" },
        { status: 400 },
      );
    }

    const [updatedUser] = await db
      .update(user)
      .set({
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        locationName: locationName || null,
        locationUpdatedAt: new Date(),
      })
      .where(eq(user.id, session.user.id))
      .returning({
        latitude: user.latitude,
        longitude: user.longitude,
        locationName: user.locationName,
        locationUpdatedAt: user.locationUpdatedAt,
      });

    return NextResponse.json({ location: updatedUser });
  } catch (error) {
    console.error("Error updating user location:", error);
    return NextResponse.json(
      { error: "Failed to update location" },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

interface AmadeusAccessTokenResponse {
  access_token: string;
  expires_in: number;
}

interface FlightOffer {
  id: string;
  price: {
    total: string;
    currency: string;
  };
  itineraries: Array<{
    duration: string;
    segments: Array<{
      departure: {
        iataCode: string;
        at: string;
      };
      arrival: {
        iataCode: string;
        at: string;
      };
      carrierCode: string;
      number: string;
    }>;
  }>;
}

// Cache for Amadeus access token
let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAmadeusAccessToken(): Promise<string> {
  const apiKey = process.env.AMADEUS_API_KEY;
  const apiSecret = process.env.AMADEUS_API_SECRET;

  if (!apiKey || !apiSecret) {
    throw new Error("Amadeus API credentials are not configured");
  }

  // Check if cached token is still valid
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token;
  }

  // Get new token
  const tokenUrl = "https://test.api.amadeus.com/v1/security/oauth2/token";
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: apiKey,
    client_secret: apiSecret,
  });

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error("Failed to get Amadeus access token");
  }

  const data: AmadeusAccessTokenResponse = await response.json();

  // Cache the token (expires in seconds, convert to milliseconds and subtract 60s for safety)
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };

  return data.access_token;
}

// POST /api/flights - Search for flights
export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { originLocationCode, destinationLocationCode, departureDate, adults = 1 } = body;

    if (!originLocationCode || !destinationLocationCode || !departureDate) {
      return NextResponse.json(
        { error: "Origin, destination, and departure date are required" },
        { status: 400 },
      );
    }

    // Format departure date to YYYY-MM-DD (Amadeus requires this format)
    let formattedDate = new Date(departureDate).toISOString().split('T')[0];
    
    // Check if date is in the past and auto-correct to tomorrow if needed
    const today = new Date();
    // Reset time to midnight for accurate date comparison
    today.setHours(0, 0, 0, 0);
    
    const checkDate = new Date(departureDate);
    checkDate.setHours(0, 0, 0, 0);

    if (checkDate < today) {
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const newDate = tomorrow.toISOString().split('T')[0];
      console.log(`Auto-corrected past date ${formattedDate} to ${newDate}`);
      formattedDate = newDate;
    }

    // Get Amadeus access token
    const accessToken = await getAmadeusAccessToken();

    // Search for flights
    const flightUrl = new URL("https://test.api.amadeus.com/v2/shopping/flight-offers");
    flightUrl.searchParams.append("originLocationCode", originLocationCode);
    flightUrl.searchParams.append("destinationLocationCode", destinationLocationCode);
    flightUrl.searchParams.append("departureDate", formattedDate);
    flightUrl.searchParams.append("adults", adults.toString());
    flightUrl.searchParams.append("max", "5"); // Limit to 5 results

    const flightResponse = await fetch(flightUrl.toString(), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!flightResponse.ok) {
      const errorData = await flightResponse.json().catch(() => ({}));
      console.error("Amadeus API error:", JSON.stringify(errorData, null, 2));

      if (flightResponse.status === 400 && errorData.errors) {
        const errorMessage = errorData.errors
          .map((e: any) => `${e.title}: ${e.detail}`)
          .join(", ");
        return NextResponse.json(
          { error: errorMessage || "Invalid parameters" },
          { status: 400 },
        );
      }

      throw new Error("Failed to fetch flights from Amadeus");
    }

    const flightData = await flightResponse.json();

    if (!flightData.data || flightData.data.length === 0) {
      return NextResponse.json(
        { error: "No flights found for the given criteria" },
        { status: 404 },
      );
    }

    // Transform the response to a simpler format
    const flights = flightData.data.map((offer: FlightOffer) => ({
      id: offer.id,
      price: {
        total: offer.price.total,
        currency: offer.price.currency,
      },
      duration: offer.itineraries[0]?.duration,
      departure: {
        airport: offer.itineraries[0]?.segments[0]?.departure.iataCode,
        time: offer.itineraries[0]?.segments[0]?.departure.at,
      },
      arrival: {
        airport: offer.itineraries[0]?.segments[offer.itineraries[0].segments.length - 1]?.arrival.iataCode,
        time: offer.itineraries[0]?.segments[offer.itineraries[0].segments.length - 1]?.arrival.at,
      },
      airline: offer.itineraries[0]?.segments[0]?.carrierCode,
      stops: offer.itineraries[0]?.segments.length - 1,
    }));

    return NextResponse.json({ flights });
  } catch (error) {
    console.error("Error in flights API:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 },
    );
  }
}

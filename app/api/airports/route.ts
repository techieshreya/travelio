import { NextRequest, NextResponse } from "next/server";

interface AmadeusAccessTokenResponse {
  access_token: string;
  expires_in: number;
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

// GET /api/airports - Search for airports by coordinates or keyword
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const latitude = searchParams.get("latitude");
    const longitude = searchParams.get("longitude");
    const keyword = searchParams.get("keyword");

    if (!latitude && !longitude && !keyword) {
      return NextResponse.json(
        { error: "Either coordinates (latitude & longitude) or keyword is required" },
        { status: 400 }
      );
    }

    const accessToken = await getAmadeusAccessToken();

    let airportUrl: URL;

    if (latitude && longitude) {
      // Search by coordinates - find nearest airport
      airportUrl = new URL("https://test.api.amadeus.com/v1/reference-data/locations/airports");
      airportUrl.searchParams.append("latitude", latitude);
      airportUrl.searchParams.append("longitude", longitude);
      airportUrl.searchParams.append("radius", "500"); // Search within 500km
      airportUrl.searchParams.append("page[limit]", "1"); // Get closest one
    } else if (keyword) {
      // Search by keyword (city name, airport name, etc.)
      airportUrl = new URL("https://test.api.amadeus.com/v1/reference-data/locations");
      airportUrl.searchParams.append("keyword", keyword);
      airportUrl.searchParams.append("subType", "AIRPORT,CITY");
      airportUrl.searchParams.append("page[limit]", "5");
    } else {
      return NextResponse.json(
        { error: "Invalid search parameters" },
        { status: 400 }
      );
    }

    const response = await fetch(airportUrl.toString(), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Amadeus Airport API error:", errorData);
      throw new Error("Failed to fetch airports from Amadeus");
    }

    const data = await response.json();

    if (!data.data || data.data.length === 0) {
      return NextResponse.json(
        { error: "No airports found" },
        { status: 404 }
      );
    }

    // Return the airports
    const airports = data.data.map((airport: any) => ({
      iataCode: airport.iataCode,
      name: airport.name,
      cityName: airport.address?.cityName,
      countryName: airport.address?.countryName,
      location: airport.geoCode,
    }));

    return NextResponse.json({ airports });
  } catch (error) {
    console.error("Error in airports API:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}

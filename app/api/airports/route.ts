import { NextRequest, NextResponse } from "next/server";

interface AmadeusAccessTokenResponse {
  access_token: string;
  expires_in: number;
}

interface Airport {
  iataCode: string;
  name: string;
  cityName: string;
  countryName: string;
  location: {
    latitude: number;
    longitude: number;
  };
}

// Fallback airports data for when API fails or returns no results
const FALLBACK_AIRPORTS: Airport[] = [
  {
    iataCode: "HND",
    name: "Haneda Airport",
    cityName: "Tokyo",
    countryName: "Japan",
    location: { latitude: 35.5494, longitude: 139.7798 },
  },
  {
    iataCode: "NRT",
    name: "Narita International Airport",
    cityName: "Tokyo",
    countryName: "Japan",
    location: { latitude: 35.772, longitude: 140.3929 },
  },
  {
    iataCode: "JFK",
    name: "John F. Kennedy International Airport",
    cityName: "New York",
    countryName: "United States",
    location: { latitude: 40.6413, longitude: -73.7781 },
  },
  {
    iataCode: "LHR",
    name: "Heathrow Airport",
    cityName: "London",
    countryName: "United Kingdom",
    location: { latitude: 51.47, longitude: -0.4543 },
  },
  {
    iataCode: "CDG",
    name: "Charles de Gaulle Airport",
    cityName: "Paris",
    countryName: "France",
    location: { latitude: 49.0097, longitude: 2.5479 },
  },
  {
    iataCode: "DXB",
    name: "Dubai International Airport",
    cityName: "Dubai",
    countryName: "United Arab Emirates",
    location: { latitude: 25.2532, longitude: 55.3657 },
  },
  {
    iataCode: "SIN",
    name: "Changi Airport",
    cityName: "Singapore",
    countryName: "Singapore",
    location: { latitude: 1.3644, longitude: 103.9915 },
  },
  {
    iataCode: "LAX",
    name: "Los Angeles International Airport",
    cityName: "Los Angeles",
    countryName: "United States",
    location: { latitude: 33.9416, longitude: -118.4085 },
  },
  {
    iataCode: "SFO",
    name: "San Francisco International Airport",
    cityName: "San Francisco",
    countryName: "United States",
    location: { latitude: 37.6213, longitude: -122.379 },
  },
];

function searchFallbackAirports(keyword: string): Airport[] {
  const term = keyword.toLowerCase();
  return FALLBACK_AIRPORTS.filter(
    (airport) =>
      airport.name.toLowerCase().includes(term) ||
      airport.cityName.toLowerCase().includes(term) ||
      airport.iataCode.toLowerCase().includes(term),
  );
}

function findNearestFallbackAirport(lat: number, lon: number): Airport[] {
  // Simple distance check
  return FALLBACK_AIRPORTS.map((airport) => {
    const dLat = airport.location.latitude - lat;
    const dLon = airport.location.longitude - lon;
    const distSq = dLat * dLat + dLon * dLon;
    return { ...airport, distSq };
  })
    .sort((a, b) => a.distSq - b.distSq)
    .slice(0, 1)
    .map(({ distSq, ...airport }) => airport);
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
        {
          error:
            "Either coordinates (latitude & longitude) or keyword is required",
        },
        { status: 400 },
      );
    }

    try {
      const accessToken = await getAmadeusAccessToken();

      let airportUrl: URL;

      if (latitude && longitude) {
        // Search by coordinates - find nearest airport
        airportUrl = new URL(
          "https://test.api.amadeus.com/v1/reference-data/locations/airports",
        );
        airportUrl.searchParams.append("latitude", latitude);
        airportUrl.searchParams.append("longitude", longitude);
        airportUrl.searchParams.append("radius", "500"); // Search within 500km
        airportUrl.searchParams.append("page[limit]", "1"); // Get closest one
      } else if (keyword) {
        // Search by keyword (city name, airport name, etc.)
        airportUrl = new URL(
          "https://test.api.amadeus.com/v1/reference-data/locations",
        );
        airportUrl.searchParams.append("keyword", keyword);
        airportUrl.searchParams.append("subType", "AIRPORT,CITY");
        airportUrl.searchParams.append("page[limit]", "5");
      } else {
        return NextResponse.json(
          { error: "Invalid search parameters" },
          { status: 400 },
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
        // Try fallback if API returns nothing
        throw new Error("No airports found in API");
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
      console.warn("Amadeus API failed or returned no results, using fallback:", error);
      
      let fallbackAirports: Airport[] = [];
      
      if (keyword) {
        fallbackAirports = searchFallbackAirports(keyword);
      } else if (latitude && longitude) {
        fallbackAirports = findNearestFallbackAirport(parseFloat(latitude), parseFloat(longitude));
      }

      if (fallbackAirports.length > 0) {
        return NextResponse.json({ airports: fallbackAirports });
      }

      // If fallback also fails, then return error
      return NextResponse.json({ error: "No airports found" }, { status: 404 });
    }
  } catch (error) {
    console.error("Error in airports API:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}

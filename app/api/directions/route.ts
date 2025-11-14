import { NextRequest, NextResponse } from "next/server"

interface DirectionsStep {
  instruction: string
  distance: string
  duration: string
  travelMode: string
}

interface DirectionsResponse {
  duration: string
  distance: string
  steps: DirectionsStep[]
  summary?: string
}

export async function POST(request: NextRequest) {
  try {
    const { origin, destination, mode = "DRIVING" } = await request.json()

    console.log(`[Directions API] Request: ${origin} → ${destination} (${mode})`)

    if (!origin || !destination) {
      return NextResponse.json(
        { error: "Origin and destination are required" },
        { status: 400 }
      )
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY

    if (!apiKey) {
      console.error("[Directions API] Google API key is not configured")
      return NextResponse.json(
        { error: "Google API key is not configured" },
        { status: 500 }
      )
    }

    // Validate transport mode
    const validModes = ["DRIVING", "TRANSIT", "WALKING", "BICYCLING"]
    const transportMode = validModes.includes(mode) ? mode : "DRIVING"

    // Call Google Maps Directions API
    const url = new URL("https://maps.googleapis.com/maps/api/directions/json")
    url.searchParams.append("origin", origin)
    url.searchParams.append("destination", destination)
    url.searchParams.append("mode", transportMode.toLowerCase())
    url.searchParams.append("key", apiKey)
    url.searchParams.append("alternatives", "false")

    const response = await fetch(url.toString())

    if (!response.ok) {
      console.error("Google Maps API error:", response.statusText)
      return NextResponse.json(
        { error: "Failed to fetch directions from Google Maps" },
        { status: response.status }
      )
    }

    const data = await response.json()

    console.log(`[Directions API] Google Maps status: ${data.status}`)

    if (data.status !== "OK") {
      console.error(`[Directions API] Error for ${transportMode}:`, data.status, data.error_message || "")

      // Handle specific error cases
      if (data.status === "ZERO_RESULTS") {
        return NextResponse.json(
          { error: `No ${transportMode.toLowerCase()} route found between these locations` },
          { status: 404 }
        )
      }

      if (data.status === "REQUEST_DENIED") {
        return NextResponse.json(
          { error: "Directions API is not enabled. Please enable the Directions API in Google Cloud Console." },
          { status: 403 }
        )
      }

      return NextResponse.json(
        { error: data.status === "INVALID_REQUEST"
          ? "Invalid request to Google Maps API"
          : `Unable to fetch directions: ${data.status}`
        },
        { status: 400 }
      )
    }

    if (!data.routes || data.routes.length === 0) {
      return NextResponse.json(
        { error: "No routes found" },
        { status: 404 }
      )
    }

    const route = data.routes[0]
    const leg = route.legs[0]

    if (!leg) {
      return NextResponse.json(
        { error: "Invalid route data" },
        { status: 500 }
      )
    }

    // Extract steps with instructions
    const steps: DirectionsStep[] = leg.steps.map((step: any) => ({
      instruction: step.html_instructions || step.instructions || "Continue",
      distance: step.distance?.text || "",
      duration: step.duration?.text || "",
      travelMode: step.travel_mode || transportMode,
    }))

    const directionsResponse: DirectionsResponse = {
      duration: leg.duration?.text || "Unknown",
      distance: leg.distance?.text || "Unknown",
      steps,
      summary: route.summary,
    }

    console.log(`[Directions API] Success: ${transportMode} - ${directionsResponse.duration}, ${directionsResponse.distance}`)

    return NextResponse.json(directionsResponse)
  } catch (error) {
    console.error("Error in directions API:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

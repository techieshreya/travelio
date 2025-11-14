"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Plane, Loader2, Clock, MapPin, DollarSign } from "lucide-react"
import { toast } from "sonner"

interface Flight {
  id: string
  price: {
    total: string
    currency: string
  }
  duration: string
  departure: {
    airport: string
    time: string
  }
  arrival: {
    airport: string
    time: string
  }
  airline: string
  stops: number
}

interface FlightSearchModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  destination: string
  departureDate?: string
}

export function FlightSearchModal({
  open,
  onOpenChange,
  destination,
  departureDate,
}: FlightSearchModalProps) {
  const [flights, setFlights] = useState<Flight[]>([])
  const [loading, setLoading] = useState(false)
  const [userLocation, setUserLocation] = useState<{ latitude: string; longitude: string } | null>(
    null
  )
  const [originAirport, setOriginAirport] = useState<string>("")

  useEffect(() => {
    if (open) {
      fetchUserLocation()
    }
  }, [open])

  const fetchUserLocation = async () => {
    try {
      const response = await fetch("/api/user/location")
      if (response.ok) {
        const data = await response.json()
        if (data.location?.latitude && data.location?.longitude) {
          setUserLocation({
            latitude: data.location.latitude,
            longitude: data.location.longitude,
          })
          // Get nearest airport code using Amadeus API
          const airportCode = await getNearestAirport(
            parseFloat(data.location.latitude),
            parseFloat(data.location.longitude)
          )
          if (airportCode) {
            setOriginAirport(airportCode)
          } else {
            toast.error("Could not find nearby airport for your location")
          }
        } else {
          toast.error("Please set your location first to search for flights")
        }
      }
    } catch (error) {
      console.error("Error fetching user location:", error)
    }
  }

  const getNearestAirport = async (lat: number, lng: number): Promise<string | null> => {
    try {
      const response = await fetch(
        `/api/airports?latitude=${lat}&longitude=${lng}`
      )

      if (response.ok) {
        const data = await response.json()
        if (data.airports && data.airports.length > 0) {
          console.log("Found nearest airport:", data.airports[0])
          return data.airports[0].iataCode
        }
      }
      return null
    } catch (error) {
      console.error("Error fetching nearest airport:", error)
      return null
    }
  }

  const searchFlights = async () => {
    if (!originAirport || !destination) {
      toast.error("Missing flight search parameters")
      return
    }

    setLoading(true)
    setFlights([]) // Clear previous results

    try {
      // Get airport code from destination using Amadeus API
      const destAirportCode = await getAirportByKeyword(destination)

      if (!destAirportCode) {
        toast.error(`Could not find airport for destination: ${destination}`)
        setLoading(false)
        return
      }

      // Format and validate departure date
      let searchDate: Date
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      if (departureDate) {
        searchDate = new Date(departureDate)
        searchDate.setHours(0, 0, 0, 0)

        // If date is in the past, use tomorrow
        if (searchDate < today) {
          const tomorrow = new Date(today)
          tomorrow.setDate(tomorrow.getDate() + 1)
          searchDate = tomorrow
          toast.info("Original date is in the past. Searching for flights from tomorrow.")
        }
      } else {
        // Default to tomorrow
        const tomorrow = new Date(today)
        tomorrow.setDate(tomorrow.getDate() + 1)
        searchDate = tomorrow
      }

      const formattedDate = searchDate.toISOString().split("T")[0]

      console.log("Flight search:", {
        origin: originAirport,
        destination: destAirportCode,
        date: formattedDate
      })

      const response = await fetch("/api/flights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originLocationCode: originAirport,
          destinationLocationCode: destAirportCode,
          departureDate: formattedDate,
          adults: 1,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setFlights(data.flights || [])

        if (data.flights.length === 0) {
          toast.info("No flights found for this route")
        }
      } else {
        const errorData = await response.json()
        console.error("Flight API error:", errorData)
        toast.error(errorData.error || "Failed to search flights")
      }
    } catch (error) {
      console.error("Error searching flights:", error)
      toast.error("Failed to search for flights")
    } finally {
      setLoading(false)
    }
  }

  const getAirportByKeyword = async (keyword: string): Promise<string | null> => {
    try {
      // First, try to geocode the destination to get coordinates and proper city name
      const geocodeResponse = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(keyword)}&key=${process.env.NEXT_PUBLIC_GOOGLE_API_KEY}`
      )

      if (geocodeResponse.ok) {
        const geocodeData = await geocodeResponse.json()

        if (geocodeData.results && geocodeData.results.length > 0) {
          const result = geocodeData.results[0]
          const { lat, lng } = result.geometry.location

          // Extract city name from address components
          const addressComponents = result.address_components
          const city = addressComponents.find((c: any) =>
            c.types.includes("locality")
          )?.long_name ||
          addressComponents.find((c: any) =>
            c.types.includes("administrative_area_level_1")
          )?.long_name

          console.log(`Geocoded "${keyword}" to:`, { city, lat, lng })

          // Try to find airport by coordinates first (more accurate)
          const coordResponse = await fetch(
            `/api/airports?latitude=${lat}&longitude=${lng}`
          )

          if (coordResponse.ok) {
            const coordData = await coordResponse.json()
            if (coordData.airports && coordData.airports.length > 0) {
              console.log("Found destination airport by coords:", coordData.airports[0])
              return coordData.airports[0].iataCode
            }
          }

          // If coordinates didn't work, try the city name
          if (city) {
            const cityResponse = await fetch(
              `/api/airports?keyword=${encodeURIComponent(city)}`
            )

            if (cityResponse.ok) {
              const cityData = await cityResponse.json()
              if (cityData.airports && cityData.airports.length > 0) {
                console.log("Found destination airport by city:", cityData.airports[0])
                return cityData.airports[0].iataCode
              }
            }
          }
        }
      }

      // Fallback: try direct keyword search
      const response = await fetch(
        `/api/airports?keyword=${encodeURIComponent(keyword)}`
      )

      if (response.ok) {
        const data = await response.json()
        if (data.airports && data.airports.length > 0) {
          console.log("Found destination airport by keyword:", data.airports[0])
          return data.airports[0].iataCode
        }
      }

      return null
    } catch (error) {
      console.error("Error fetching airport by keyword:", error)
      return null
    }
  }

  const formatDuration = (duration: string) => {
    // Parse ISO 8601 duration format (e.g., "PT2H30M")
    const match = duration.match(/PT(\d+H)?(\d+M)?/)
    if (!match) return duration

    const hours = match[1] ? match[1].replace("H", "h ") : ""
    const minutes = match[2] ? match[2].replace("M", "m") : ""
    return `${hours}${minutes}`.trim()
  }

  const formatDateTime = (dateTimeString: string) => {
    const date = new Date(dateTimeString)
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const convertToINR = (amount: string, currency: string): { inr: number; original: string; currency: string } => {
    const price = parseFloat(amount)

    // Approximate exchange rates (update these periodically)
    const exchangeRates: { [key: string]: number } = {
      EUR: 90,    // 1 EUR ≈ 90 INR
      USD: 83,    // 1 USD ≈ 83 INR
      GBP: 105,   // 1 GBP ≈ 105 INR
      CAD: 61,    // 1 CAD ≈ 61 INR
      AUD: 54,    // 1 AUD ≈ 54 INR
      INR: 1,     // Already in INR
    }

    const rate = exchangeRates[currency] || 1
    const inrPrice = Math.round(price * rate)

    return {
      inr: inrPrice,
      original: amount,
      currency: currency
    }
  }

  const isIndianAirport = (airportCode: string): boolean => {
    // Common Indian airport codes
    const indianAirports = ['DEL', 'BOM', 'BLR', 'MAA', 'CCU', 'HYD', 'AMD', 'COK', 'GOI', 'PNQ', 'JAI', 'TRV', 'IXC']
    return indianAirports.includes(airportCode.toUpperCase())
  }

  useEffect(() => {
    if (open && originAirport) {
      searchFlights()
    }
  }, [open, originAirport])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plane className="w-5 h-5" />
            Available Flights to {destination}
          </DialogTitle>
          <DialogDescription>
            {loading
              ? "Finding the best flight options for you..."
              : userLocation && originAirport
              ? `Flights from ${originAirport}`
              : "Set your location to search for flights"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-10 h-10 animate-spin text-primary" />
              <div className="text-center">
                <p className="text-sm font-medium text-foreground">Searching for flights...</p>
                <p className="text-xs text-muted-foreground mt-1">This may take a few moments</p>
              </div>
            </div>
          ) : flights.length > 0 ? (
            flights.map((flight) => (
              <div
                key={flight.id}
                className="border border-border rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Plane className="w-5 h-5 text-primary" />
                    <span className="font-semibold">{flight.airline}</span>
                    <span className="text-sm text-muted-foreground">
                      {flight.stops === 0 ? "Direct" : `${flight.stops} stop${flight.stops > 1 ? "s" : ""}`}
                    </span>
                  </div>
                  <div className="flex flex-col items-end">
                    {isIndianAirport(originAirport) ? (
                      <>
                        <div className="flex items-center gap-1">
                          <span className="text-lg font-bold text-foreground">
                            ₹{convertToINR(flight.price.total, flight.price.currency).inr.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {flight.price.total} {flight.price.currency}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-1">
                        <DollarSign className="w-4 h-4 text-primary" />
                        <span className="text-lg font-bold">
                          {flight.price.total} {flight.price.currency}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 items-center">
                  <div>
                    <div className="text-sm text-muted-foreground">Departure</div>
                    <div className="font-semibold">{flight.departure.airport}</div>
                    <div className="text-sm">{formatDateTime(flight.departure.time)}</div>
                  </div>

                  <div className="flex flex-col items-center">
                    <Clock className="w-4 h-4 text-muted-foreground mb-1" />
                    <div className="text-sm text-muted-foreground">{formatDuration(flight.duration)}</div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm text-muted-foreground">Arrival</div>
                    <div className="font-semibold">{flight.arrival.airport}</div>
                    <div className="text-sm">{formatDateTime(flight.arrival.time)}</div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              {userLocation
                ? "No flights found. Try adjusting your search parameters."
                : "Please set your location to search for flights"}
            </div>
          )}
        </div>

        {!userLocation && (
          <div className="mt-4 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">
              To search for flights, please set your current location from the dashboard.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

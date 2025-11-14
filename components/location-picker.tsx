"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { MapPin, Loader2 } from "lucide-react"
import { toast } from "sonner"

interface UserLocation {
  latitude: string | null
  longitude: string | null
  locationName: string | null
  locationUpdatedAt: Date | null
}

export function LocationPicker() {
  const [location, setLocation] = useState<UserLocation | null>(null)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)

  // Fetch user's saved location
  useEffect(() => {
    fetchUserLocation()
  }, [])

  const fetchUserLocation = async () => {
    try {
      const response = await fetch("/api/user/location")

      if (response.ok) {
        const data = await response.json()
        setLocation(data.location)
      }
    } catch (error) {
      console.error("Error fetching location:", error)
    } finally {
      setFetching(false)
    }
  }

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser")
      return
    }

    setLoading(true)

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords

        try {
          // Get location name using reverse geocoding
          const locationName = await reverseGeocode(latitude, longitude)

          // Save to database
          const response = await fetch("/api/user/location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              latitude,
              longitude,
              locationName,
            }),
          })

          if (response.ok) {
            const data = await response.json()
            setLocation(data.location)
            toast.success("Location saved successfully")
          } else {
            toast.error("Failed to save location")
          }
        } catch (error) {
          console.error("Error saving location:", error)
          toast.error("Failed to save location")
        } finally {
          setLoading(false)
        }
      },
      (error) => {
        console.error("Error getting location:", error)
        toast.error("Failed to get your location. Please enable location access.")
        setLoading(false)
      }
    )
  }

  const reverseGeocode = async (lat: number, lng: number): Promise<string> => {
    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${process.env.NEXT_PUBLIC_GOOGLE_API_KEY}`
      )
      const data = await response.json()

      if (data.results && data.results.length > 0) {
        // Get city and country
        const addressComponents = data.results[0].address_components
        const city = addressComponents.find((c: any) =>
          c.types.includes("locality") || c.types.includes("administrative_area_level_1")
        )
        const country = addressComponents.find((c: any) => c.types.includes("country"))

        return `${city?.long_name || ""}, ${country?.long_name || ""}`.trim()
      }

      return "Unknown location"
    } catch (error) {
      console.error("Reverse geocoding error:", error)
      return "Unknown location"
    }
  }

  if (fetching) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading location...
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      {location?.latitude && location?.longitude ? (
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-primary" />
          <div className="flex flex-col">
            <span className="text-sm font-medium">{location.locationName || "Current Location"}</span>
            <span className="text-xs text-muted-foreground">
              {location.latitude}, {location.longitude}
            </span>
          </div>
        </div>
      ) : (
        <span className="text-sm text-muted-foreground">No location set</span>
      )}

      <Button
        onClick={getCurrentLocation}
        disabled={loading}
        variant="outline"
        size="sm"
        className="gap-2"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Getting location...
          </>
        ) : (
          <>
            <MapPin className="w-4 h-4" />
            {location?.latitude ? "Update Location" : "Set Location"}
          </>
        )}
      </Button>
    </div>
  )
}

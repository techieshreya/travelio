"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { MapPin, Loader2, Edit } from "lucide-react"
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
  const [showManualDialog, setShowManualDialog] = useState(false)
  const [manualLocation, setManualLocation] = useState("")
  const [manualLoading, setManualLoading] = useState(false)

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
          await saveLocation(latitude, longitude, locationName)
        } catch (error) {
          console.error("Error saving location:", error)
          toast.error("Failed to save location")
        } finally {
          setLoading(false)
        }
      },
      (error) => {
        console.error("Error getting location:", error)
        toast.error("Failed to get your location. Please enable location access or set it manually.")
        setLoading(false)
      }
    )
  }

  const handleManualLocation = async () => {
    if (!manualLocation.trim()) {
      toast.error("Please enter a location")
      return
    }

    setManualLoading(true)

    try {
      // Geocode the location name to get coordinates
      const coords = await geocodeLocation(manualLocation)

      if (coords) {
        await saveLocation(coords.lat, coords.lng, manualLocation)
        setShowManualDialog(false)
        setManualLocation("")
      } else {
        toast.error("Could not find location. Please try a different search term.")
      }
    } catch (error) {
      console.error("Error saving manual location:", error)
      toast.error("Failed to save location")
    } finally {
      setManualLoading(false)
    }
  }

  const saveLocation = async (latitude: number, longitude: number, locationName: string) => {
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
  }

  const geocodeLocation = async (locationName: string): Promise<{ lat: number; lng: number } | null> => {
    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(locationName)}&key=${process.env.NEXT_PUBLIC_GOOGLE_API_KEY}`
      )
      const data = await response.json()

      if (data.results && data.results.length > 0) {
        const { lat, lng } = data.results[0].geometry.location
        return { lat, lng }
      }

      return null
    } catch (error) {
      console.error("Geocoding error:", error)
      return null
    }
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
    <>
      <div className="flex items-center gap-3 flex-wrap">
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
              Auto-detect
            </>
          )}
        </Button>

        <Button
          onClick={() => setShowManualDialog(true)}
          variant="outline"
          size="sm"
          className="gap-2"
        >
          <Edit className="w-4 h-4" />
          Set Manually
        </Button>
      </div>

      {/* Manual Location Dialog */}
      <Dialog open={showManualDialog} onOpenChange={setShowManualDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Your Location Manually</DialogTitle>
            <DialogDescription>
              Enter your city name or address. This will be used to search for flights from your location.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <label htmlFor="location" className="text-sm font-medium">
                Location
              </label>
              <Input
                id="location"
                placeholder="e.g., New York, USA or London, UK"
                value={manualLocation}
                onChange={(e) => setManualLocation(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !manualLoading) {
                    handleManualLocation()
                  }
                }}
              />
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowManualDialog(false)
                  setManualLocation("")
                }}
                disabled={manualLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleManualLocation}
                disabled={manualLoading || !manualLocation.trim()}
              >
                {manualLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  "Save Location"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

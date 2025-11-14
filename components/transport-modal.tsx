"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2, Car, Train, PersonStanding, Bike, MapPin, Clock, Navigation } from "lucide-react"

interface TransportStep {
  instruction: string
  distance: string
  duration: string
  travelMode: string
}

interface TransportRoute {
  duration: string
  distance: string
  steps: TransportStep[]
  summary?: string
}

interface TransportModalProps {
  isOpen: boolean
  onClose: () => void
  origin: string
  destination: string
}

export function TransportModal({ isOpen, onClose, origin, destination }: TransportModalProps) {
  const [loading, setLoading] = useState(false)
  const [fetched, setFetched] = useState(false)
  const [routes, setRoutes] = useState<Record<string, TransportRoute | null>>({
    DRIVING: null,
    TRANSIT: null,
    WALKING: null,
    BICYCLING: null,
  })
  const [error, setError] = useState<string | null>(null)

  const transportModes = [
    { key: "TRANSIT", label: "Transit", icon: Train },
    { key: "DRIVING", label: "Driving", icon: Car },
    { key: "WALKING", label: "Walking", icon: PersonStanding },
    { key: "BICYCLING", label: "Bicycling", icon: Bike },
  ]

  const fetchDirections = async () => {
    setLoading(true)
    setError(null)

    try {
      const results: Record<string, TransportRoute | null> = {
        DRIVING: null,
        TRANSIT: null,
        WALKING: null,
        BICYCLING: null,
      }

      // Fetch all transport modes in parallel
      const promises = transportModes.map(async (mode) => {
        try {
          const response = await fetch("/api/directions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              origin,
              destination,
              mode: mode.key,
            }),
          })

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}))
            console.log(`${mode.key}: No route found - ${errorData.error || response.statusText}`)

            // If API not enabled, set a global error
            if (response.status === 403) {
              throw new Error(errorData.error || "API not enabled")
            }

            return { mode: mode.key, data: null }
          }

          const data = await response.json()
          console.log(`${mode.key}: Route found - ${data.duration}, ${data.distance}`)
          return { mode: mode.key, data }
        } catch (err) {
          console.error(`Error fetching ${mode.key}:`, err)
          return { mode: mode.key, data: null }
        }
      })

      const responses = await Promise.all(promises)
      responses.forEach(({ mode, data }) => {
        results[mode] = data
      })

      console.log("All routes fetched:", {
        driving: !!results.DRIVING,
        transit: !!results.TRANSIT,
        walking: !!results.WALKING,
        bicycling: !!results.BICYCLING,
      })

      setRoutes(results)
      setFetched(true)
    } catch (err) {
      setError("Failed to fetch transport options. Please try again.")
      console.error("Error fetching directions:", err)
    } finally {
      setLoading(false)
    }
  }

  // Fetch directions when modal opens
  useEffect(() => {
    if (isOpen && !loading && !fetched) {
      console.log("Modal opened - fetching directions...")
      fetchDirections()
    }
  }, [isOpen])

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      // Reset state when closing
      setFetched(false)
      setRoutes({
        DRIVING: null,
        TRANSIT: null,
        WALKING: null,
        BICYCLING: null,
      })
      setError(null)
      onClose()
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Navigation className="h-5 w-5" />
            Local Transport Options
          </DialogTitle>
          <DialogDescription>
            Compare different ways to travel from {origin} to {destination}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-2 pb-4 border-b">
          <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0 text-muted-foreground" />
          <div className="flex-1 text-sm">
            <div className="font-medium text-foreground">From: {origin}</div>
            <div className="font-medium text-foreground mt-1">To: {destination}</div>
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-3 text-muted-foreground">Loading transport options...</span>
          </div>
        )}

        {error && (
          <Card className="border-destructive">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-6 w-6 text-destructive"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-destructive mb-2">Configuration Error</h3>
                  <p className="text-sm text-foreground mb-3">{error}</p>
                  {error.includes("Directions API") && (
                    <div className="bg-muted/50 p-3 rounded-md text-sm mb-3">
                      <p className="font-medium mb-2">To fix this:</p>
                      <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                        <li>Go to <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Google Cloud Console</a></li>
                        <li>Navigate to APIs & Services → Library</li>
                        <li>Search for "Directions API"</li>
                        <li>Click Enable</li>
                      </ol>
                    </div>
                  )}
                  <Button onClick={fetchDirections} variant="outline" size="sm">
                    Retry
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {!loading && !error && fetched && (
          <Tabs
            defaultValue={
              transportModes.find(m => routes[m.key] !== null)?.key || "DRIVING"
            }
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-4">
              {transportModes.map((mode) => {
                const Icon = mode.icon
                const hasRoute = routes[mode.key] !== null
                return (
                  <TabsTrigger
                    key={mode.key}
                    value={mode.key}
                    className="flex items-center gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                  >
                    <Icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{mode.label}</span>
                  </TabsTrigger>
                )
              })}
            </TabsList>

            {transportModes.map((mode) => {
              const route = routes[mode.key]
              const Icon = mode.icon

              return (
                <TabsContent key={mode.key} value={mode.key} className="mt-4">
                  {route ? (
                    <Card>
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-6 mb-6 pb-4 border-b">
                          <div className="flex items-center gap-2">
                            <Clock className="h-5 w-5 text-primary" />
                            <div>
                              <div className="text-2xl font-bold">{route.duration}</div>
                              <div className="text-sm text-muted-foreground">Duration</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Navigation className="h-5 w-5 text-primary" />
                            <div>
                              <div className="text-2xl font-bold">{route.distance}</div>
                              <div className="text-sm text-muted-foreground">Distance</div>
                            </div>
                          </div>
                        </div>

                        {route.summary && (
                          <div className="mb-4 text-sm text-muted-foreground">
                            Route: {route.summary}
                          </div>
                        )}

                        <div className="space-y-3">
                          <h4 className="font-semibold text-sm">Directions:</h4>
                          {route.steps.map((step, index) => (
                            <div key={index} className="flex gap-3 items-start">
                              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium">
                                {index + 1}
                              </div>
                              <div className="flex-1">
                                <div
                                  className="text-sm"
                                  dangerouslySetInnerHTML={{ __html: step.instruction }}
                                />
                                <div className="text-xs text-muted-foreground mt-1">
                                  {step.distance} • {step.duration}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    <Card>
                      <CardContent className="pt-6">
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                          <Icon className="h-12 w-12 text-muted-foreground/50 mb-4" />
                          <h3 className="font-semibold text-lg mb-2">
                            No {mode.label} Route Available
                          </h3>
                          <p className="text-sm text-muted-foreground max-w-md">
                            {mode.key === "TRANSIT"
                              ? "Public transit information is not available for this route. This may be because the locations are not serviced by public transportation."
                              : mode.key === "BICYCLING"
                              ? "Bicycling directions are not available for this route. This may be due to distance or lack of bike-friendly paths."
                              : `${mode.label} directions could not be found for this route.`
                            }
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>
              )
            })}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}

"use client"

import { useState } from "react"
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
      const results: Record<string, TransportRoute | null> = {}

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
            console.error(`Failed to fetch ${mode.key} directions`)
            return { mode: mode.key, data: null }
          }

          const data = await response.json()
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

      setRoutes(results)
    } catch (err) {
      setError("Failed to fetch transport options. Please try again.")
      console.error("Error fetching directions:", err)
    } finally {
      setLoading(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    if (open && !loading && Object.values(routes).every(r => r === null)) {
      // Fetch directions when modal opens for the first time
      fetchDirections()
    }
    if (!open) {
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
          <DialogDescription className="flex items-start gap-2 pt-2">
            <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="font-medium text-foreground">From: {origin}</div>
              <div className="font-medium text-foreground mt-1">To: {destination}</div>
            </div>
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-3 text-muted-foreground">Loading transport options...</span>
          </div>
        )}

        {error && (
          <div className="bg-destructive/10 text-destructive px-4 py-3 rounded-md">
            {error}
            <Button onClick={fetchDirections} variant="outline" size="sm" className="ml-4">
              Retry
            </Button>
          </div>
        )}

        {!loading && !error && Object.values(routes).some(r => r !== null) && (
          <Tabs defaultValue="TRANSIT" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              {transportModes.map((mode) => {
                const Icon = mode.icon
                const hasRoute = routes[mode.key] !== null
                return (
                  <TabsTrigger
                    key={mode.key}
                    value={mode.key}
                    disabled={!hasRoute}
                    className="flex items-center gap-2"
                  >
                    <Icon className="h-4 w-4" />
                    {mode.label}
                  </TabsTrigger>
                )
              })}
            </TabsList>

            {transportModes.map((mode) => {
              const route = routes[mode.key]
              if (!route) return null

              return (
                <TabsContent key={mode.key} value={mode.key} className="mt-4">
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
                </TabsContent>
              )
            })}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}

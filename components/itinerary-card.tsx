"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { MapPin, Calendar, Trash2, ChevronRight, Bookmark, DollarSign, Plane } from "lucide-react"
import { FlightSearchModal } from "@/components/flight-search-modal"

interface Itinerary {
  id: string
  title: string
  destination: string
  startDate: string
  endDate: string
  activities: string[]
  budget?: number
  savedTrips?: boolean
  createdAt: Date
}

interface ItineraryCardProps {
  itinerary: Itinerary
  onDelete: (id: string) => void
  onToggleSave: (id: string) => void
  isListView?: boolean
}

export function ItineraryCard({ itinerary, onDelete, onToggleSave, isListView = false }: ItineraryCardProps) {
  const router = useRouter()
  const [showFlightModal, setShowFlightModal] = useState(false)
  const startDate = new Date(itinerary.startDate)
  const endDate = new Date(itinerary.endDate)
  const daysCount = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
  const isUpcoming = startDate > new Date()

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  }

  const handleViewDetails = () => {
    router.push(`/dashboard/itinerary/${itinerary.id}`)
  }

  if (isListView) {
    return (
      <Card className="group bg-card/60 border-border/50 backdrop-blur-sm hover:shadow-lg transition-all duration-300 overflow-hidden">
        <div className={`h-1 ${isUpcoming ? "bg-accent" : "bg-secondary"}`} />
        <CardContent className="py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h3 className="text-lg font-semibold text-foreground">{itinerary.title}</h3>
                <div
                  className={`px-2.5 py-1 text-xs font-medium ${
                    isUpcoming ? "bg-accent/10 text-accent" : "bg-secondary/10 text-secondary"
                  }`}
                >
                  {daysCount} days
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-primary" />
                  {itinerary.destination}
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4 text-primary" />
                  {formatDate(startDate)} – {formatDate(endDate)}
                </div>
                {itinerary.budget && (
                  <div className="flex items-center gap-1">
                    <DollarSign className="w-4 h-4 text-primary" />${itinerary.budget.toLocaleString()}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => onToggleSave(itinerary.id)}
                variant="ghost"
                size="sm"
                className={`${itinerary.savedTrips ? "text-accent" : "text-muted-foreground"} hover:text-accent border border-border/50`}
              >
                <Bookmark className="w-4 h-4" />
              </Button>
              <Button
                onClick={() => onDelete(itinerary.id)}
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive hover:bg-destructive/10 border border-border/50"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="group bg-card/60 border-border/50 backdrop-blur-sm hover:shadow-lg transition-all duration-300 overflow-hidden">
      <div className={`h-1 ${isUpcoming ? "bg-accent" : "bg-secondary"}`} />

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <CardTitle className="text-lg leading-tight">{itinerary.title}</CardTitle>
            <div className="flex items-center gap-1 mt-2 text-sm text-muted-foreground">
              <MapPin className="w-4 h-4" />
              {itinerary.destination}
            </div>
          </div>
          <div
            className={`px-2.5 py-1 text-xs font-medium ${
              isUpcoming ? "bg-accent/10 text-accent" : "bg-secondary/10 text-secondary"
            }`}
          >
            {daysCount} days
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Date Range */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="w-4 h-4 text-primary" />
          <span>{formatDate(startDate)}</span>
          <span className="text-border">–</span>
          <span>{formatDate(endDate)}</span>
        </div>

        {/* Budget */}
        {itinerary.budget && (
          <div className="flex items-center gap-2 text-sm">
            <DollarSign className="w-4 h-4 text-primary" />
            <span className="text-foreground font-medium">${itinerary.budget.toLocaleString()}</span>
            <span className="text-muted-foreground">budget</span>
          </div>
        )}

        {/* Activities */}
        {itinerary.activities.length > 0 && (
          <div>
            <p className="text-xs font-medium text-foreground/70 mb-2">Activities</p>
            <div className="flex flex-wrap gap-1.5">
              {itinerary.activities.slice(0, 3).map((activity, index) => (
                <span
                  key={index}
                  className="inline-block px-2 py-1 text-xs bg-primary/10 text-primary border border-primary/20"
                >
                  {activity}
                </span>
              ))}
              {itinerary.activities.length > 3 && (
                <span className="inline-block px-2 py-1 text-xs bg-muted text-muted-foreground">
                  +{itinerary.activities.length - 3}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <Button
            onClick={handleViewDetails}
            className="flex-1 gap-1 bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20"
            variant="ghost"
          >
            View Details
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button
            onClick={() => setShowFlightModal(true)}
            variant="ghost"
            size="sm"
            className="gap-1 text-accent hover:text-accent hover:bg-accent/10 border border-accent/20"
            title="Find Flights"
          >
            <Plane className="w-4 h-4" />
          </Button>
          <Button
            onClick={() => onToggleSave(itinerary.id)}
            variant="ghost"
            size="sm"
            className={`${itinerary.savedTrips ? "text-accent" : "text-muted-foreground"} hover:text-accent border border-border/50`}
          >
            <Bookmark className="w-4 h-4" />
          </Button>
          <Button
            onClick={() => onDelete(itinerary.id)}
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive hover:bg-destructive/10 border border-border/50"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        {/* Flight Search Modal */}
        <FlightSearchModal
          open={showFlightModal}
          onOpenChange={setShowFlightModal}
          destination={itinerary.destination}
          departureDate={itinerary.startDate}
        />
      </CardContent>
    </Card>
  )
}

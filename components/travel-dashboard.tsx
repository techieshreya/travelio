"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ItineraryForm } from "./itinerary-form";
import { ItineraryCard } from "./itinerary-card";
import { LocationPicker } from "./location-picker";
import { MapPin, Plus, Leaf, Filter, LayoutGrid, List } from "lucide-react";
import { auth } from "@/lib/auth";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";

interface Itinerary {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  activities: string[];
  budget?: number;
  savedTrips?: boolean;
  createdAt: Date;
}

export function TravelDashboard() {
  const router = useRouter();
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filterStatus, setFilterStatus] = useState<"all" | "upcoming" | "past">(
    "all",
  );
  const [sortBy, setSortBy] = useState<"date" | "title" | "budget">("date");

  // Load itineraries from database
  useEffect(() => {
    const loadItineraries = async () => {
      try {
        const response = await fetch("/api/itinerary");
        if (!response.ok) throw new Error("Failed to load itineraries");

        const data = await response.json();

        // Transform database itineraries to component format
        const transformedItineraries: Itinerary[] = data.itineraries.map(
          (item: any) => {
            const days = item.days as any[];
            const firstDay = days[0];
            const lastDay = days[days.length - 1];
            const numberOfDays = days.length;

            // Calculate start and end dates based on number of days
            const startDate = new Date(item.createdAt);
            const endDate = new Date(startDate);
            endDate.setDate(startDate.getDate() + numberOfDays - 1);

            return {
              id: item.id.toString(),
              title: item.title,
              destination: item.destination || "Unknown",
              startDate: startDate.toISOString(),
              endDate: endDate.toISOString(),
              activities:
                firstDay?.activities?.map((a: any) => a.location) || [],
              budget: undefined,
              savedTrips: true,
              createdAt: new Date(item.createdAt),
            };
          },
        );

        setItineraries(transformedItineraries);
      } catch (error) {
        console.error("Error loading itineraries:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadItineraries();
  }, []);

  const handleAddItinerary = async (data: { prompt: string }) => {
    try {
      // Create itinerary in database first
      const response = await fetch("/api/itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          days: [], // Empty initially
          title: "New Journey",
          destination: null,
          mapLocation: null,
        }),
      });

      if (!response.ok) throw new Error("Failed to create itinerary");
      const { itinerary } = await response.json();

      // Navigate to the itinerary page with ID and prompt
      const params = new URLSearchParams({ prompt: data.prompt });
      router.push(`/dashboard/itinerary/${itinerary.id}?${params.toString()}`);
    } catch (error) {
      console.error("Error creating itinerary:", error);
    }
  };

  const handleDeleteItinerary = async (id: string) => {
    try {
      const response = await fetch(`/api/itinerary/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete itinerary");

      setItineraries(itineraries.filter((i) => i.id !== id));
    } catch (error) {
      console.error("Error deleting itinerary:", error);
    }
  };

  const handleToggleSave = (id: string) => {
    setItineraries(
      itineraries.map((i) =>
        i.id === id ? { ...i, savedTrips: !i.savedTrips } : i,
      ),
    );
  };

  const filteredItineraries = itineraries
    .filter((i) => {
      const matchesSearch =
        i.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        i.destination.toLowerCase().includes(searchQuery.toLowerCase());

      const now = new Date();
      const startDate = new Date(i.startDate);

      if (filterStatus === "upcoming") return matchesSearch && startDate > now;
      if (filterStatus === "past") return matchesSearch && startDate <= now;
      return matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === "date") {
        return (
          new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
        );
      }
      if (sortBy === "title") {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "budget") {
        return (b.budget || 0) - (a.budget || 0);
      }
      return 0;
    });
  const handleSignout = async () => {
    await authClient.signOut();
    toast.success("Signed out successfully");
  };

  return (
    <div className="min-h-screen  from-background via-background to-muted/30">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/40 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-primary/10">
              <Leaf className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">
                Journey Planner
              </h1>
              <p className="text-sm text-muted-foreground">
                Plan, organize, and save your nature adventures
              </p>
            </div>
          </div>

          {/* Location Picker */}
          <div className="mb-4">
            <LocationPicker />
          </div>

          {/* Search Bar */}
          <div className="flex gap-3 items-center flex-wrap">
            <div className="flex-1 min-w-64 relative">
              <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by destination or title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-background border-border/50 focus-visible:ring-primary"
              />
            </div>
            <Button
              onClick={() => setShowForm(!showForm)}
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Journey</span>
            </Button>
            <Button
              onClick={handleSignout}
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {showForm && (
          <div className="mb-8 animate-in fade-in slide-in-from-top-2">
            <ItineraryForm
              onSubmit={handleAddItinerary}
              onCancel={() => setShowForm(false)}
            />
          </div>
        )}

        <div className="mb-8">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 mb-6">
            <MapPin className="w-5 h-5 text-primary" />
            Your Adventures
          </h2>

          {/* Filter and View Controls */}
          <div className="flex flex-wrap gap-3 items-center bg-card/40 border border-border/50 p-4">
            <div className="flex gap-2 items-center">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">
                Filter:
              </span>
              <Button
                variant={filterStatus === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterStatus("all")}
                className="border-border/50"
              >
                All
              </Button>
              <Button
                variant={filterStatus === "upcoming" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterStatus("upcoming")}
                className="border-border/50"
              >
                Upcoming
              </Button>
              <Button
                variant={filterStatus === "past" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterStatus("past")}
                className="border-border/50"
              >
                Past
              </Button>
            </div>

            <div className="hidden sm:flex gap-2 items-center ml-auto">
              <span className="text-sm font-medium text-muted-foreground">
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-1 text-sm bg-background border border-border/50 text-foreground"
              >
                <option value="date">Date</option>
                <option value="title">Title</option>
                <option value="budget">Budget</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="flex gap-1 ml-auto sm:ml-0">
              <Button
                variant={viewMode === "grid" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("grid")}
                className="border-border/50"
              >
                <LayoutGrid className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="border-border/50"
              >
                <List className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <p className="text-sm text-muted-foreground mt-3">
            {filteredItineraries.length} of {itineraries.length} journeys
          </p>
        </div>

        {/* Itineraries List/Grid */}
        {isLoading ? (
          <Card className="bg-card/60 border-border/50 backdrop-blur-sm">
            <CardContent className="pt-12 pb-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">
                Loading your itineraries...
              </p>
            </CardContent>
          </Card>
        ) : filteredItineraries.length === 0 ? (
          <Card className="bg-card/60 border-border/50 backdrop-blur-sm">
            <CardContent className="pt-12 pb-12 text-center">
              <Leaf className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">
                {searchQuery
                  ? "No journeys match your search"
                  : "No journeys yet. Start planning your adventure!"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div
            className={
              viewMode === "grid"
                ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                : "space-y-4"
            }
          >
            {filteredItineraries.map((itinerary) => (
              <ItineraryCard
                key={itinerary.id}
                itinerary={itinerary}
                onDelete={handleDeleteItinerary}
                onToggleSave={handleToggleSave}
                isListView={viewMode === "list"}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

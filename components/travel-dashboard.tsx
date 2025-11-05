"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ItineraryForm } from "./itinerary-form";
import { ItineraryCard } from "./itinerary-card";
import { MapPin, Plus, Leaf, Filter, LayoutGrid, List } from "lucide-react";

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
  const [itineraries, setItineraries] = useState<Itinerary[]>([
    {
      id: "1",
      title: "Mountain Retreat",
      destination: "Swiss Alps",
      startDate: "2025-06-15",
      endDate: "2025-06-22",
      activities: ["Hiking", "Mountain biking", "Scenic photography"],
      budget: 2500,
      savedTrips: true,
      createdAt: new Date("2025-01-15"),
    },
  ]);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filterStatus, setFilterStatus] = useState<"all" | "upcoming" | "past">(
    "all",
  );
  const [sortBy, setSortBy] = useState<"date" | "title" | "budget">("date");

  const handleAddItinerary = (data: { prompt: string }) => {
    const itinerary: Itinerary = {
      id: Date.now().toString(),
      title: "AI-Generated Journey",
      destination: "TBD",
      startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      activities: [data.prompt],
      budget: undefined,
      savedTrips: false,
      createdAt: new Date(),
    };
    setItineraries([itinerary, ...itineraries]);
    setShowForm(false);
  };

  const handleDeleteItinerary = (id: string) => {
    setItineraries(itineraries.filter((i) => i.id !== id));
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
        {filteredItineraries.length === 0 ? (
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

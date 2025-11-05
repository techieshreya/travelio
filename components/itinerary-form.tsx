"use client";

import type React from "react";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";

interface ItineraryFormProps {
  onSubmit: (data: { prompt: string }) => void;
  onCancel: () => void;
}

export function ItineraryForm({ onSubmit, onCancel }: ItineraryFormProps) {
  const [prompt, setPrompt] = useState("");
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim()) {
      onSubmit({
        prompt: prompt.trim(),
      });
      setPrompt("");
      router.push("/itinerary");
    }
  };

  return (
    <Card className="bg-card/80 border-border/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle>Plan Your Next Adventure</CardTitle>
        <CardDescription>
          Create a new itinerary for your nature journey
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground">
              Prompt
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your dream adventure..."
              className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              required
            />
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <Button
              type="button"
              onClick={onCancel}
              variant="outline"
              className="border-border/50 hover:bg-muted bg-transparent"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
              onClick={() => {
                router.push("/dashboard/itinerary");
              }}
            >
              Create Journey
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

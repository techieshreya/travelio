"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { type Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { GoogleGenAI, mcpToTool } from "@google/genai";
import { toast } from "sonner";
import Playground, {
  type PlaygroundRef,
} from "@/components/components-react/Playground";
import {
  ChatState,
  marked,
  EXAMPLE_PROMPTS,
  clearLocalStorage,
} from "@/lib/playgroundUtils";
import {
  startMcpGoogleMapServer,
  type MapParams,
} from "@/components/main/mcp_maps_server";
import type { ItineraryDay } from "@/components/main/mcp_maps_server";

async function startClient(transport: Transport) {
  const client = new Client({ name: "AI Studio", version: "1.0.0" });
  await client.connect(transport);
  return client;
}

const SYSTEM_INSTRUCTIONS = `You are an expert travel planner named travel chat (not gemini). Your goal is to create detailed itineraries based on user requests.

When asked to create a travel plan, you MUST:
1. First, generate and explain the itinerary to the user in a clear, day-by-day format in the chat
2. Then, call the display_itinerary_on_map tool with the complete itinerary data

IMPORTANT: The display_itinerary_on_map function requires an "itinerary" parameter that is an array of day objects. Each day must have:
- day: number (e.g., 1, 2, 3)
- title: string (e.g., "Arrival and Exploration")
- activities: array of activity objects, each with:
  - location: string (name of the place)
  - description: string (what to do there)
  - time: string (optional, e.g., "9:00 AM")

Example function call structure:
{
  "itinerary": [
    {
      "day": 1,
      "title": "Arrival and Exploration",
      "activities": [
        {
          "location": "Golden Gate Bridge",
          "description": "Visit the iconic bridge and take photos",
          "time": "10:00 AM"
        }
      ]
    }
  ]
}

If the user asks to clear the plan, use the clear_map tool.`;

const ai = new GoogleGenAI({
  apiKey: process.env.NEXT_PUBLIC_GOOGLE_API_KEY,
});

function createAiChat(mcpClient: Client) {
  return ai.chats.create({
    model: "gemini-2.5-flash",
    config: {
      systemInstruction: SYSTEM_INSTRUCTIONS,
      tools: [mcpToTool(mcpClient)],
    },
  });
}

interface TravelPlannerProps {
  itineraryId?: string;
  initialPrompt?: string;
  previewMode?: boolean;
  shareData?: {
    title: string;
    destination: string | null;
    days: any;
    messages: any;
    mapLocation: string | null;
  };
}

export default function TravelPlanner({
  itineraryId = "new",
  initialPrompt,
  previewMode = false,
  shareData,
}: TravelPlannerProps) {
  const playgroundRef = useRef<PlaygroundRef>(null);
  const mapQueryHandlerRef = useRef<((params: MapParams) => void) | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [currentItineraryId, setCurrentItineraryId] = useState<number | null>(
    itineraryId !== "new" ? parseInt(itineraryId) : null,
  );
  const [isSharing, setIsSharing] = useState(false);
  const [showShareBox, setShowShareBox] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [isCloning, setIsCloning] = useState(false);
  const router = useRouter();
  const hasAutoSentPrompt = useRef(false);

  // Auto-save function
  const saveItinerary = async (
    itinerary: ItineraryDay[],
    title?: string,
    destination?: string,
    mapLocation?: string,
    messages?: Array<{ role: string; content: string }>,
  ) => {
    try {
      const targetId =
        currentItineraryId ||
        (itineraryId !== "new" ? parseInt(itineraryId) : null);

      if (targetId) {
        // Update existing itinerary
        const response = await fetch(`/api/itinerary/${targetId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            days: itinerary,
            title: title || `Trip to ${destination || "Unknown"}`,
            destination,
            mapLocation,
            messages: messages || [],
          }),
        });

        if (!response.ok) throw new Error("Failed to update itinerary");
        console.log("Itinerary updated with chat messages");

        // Set the ID if not already set
        if (!currentItineraryId) {
          setCurrentItineraryId(targetId);
        }
      } else {
        console.warn("No itinerary ID available for saving");
      }
    } catch (error) {
      console.error("Error saving itinerary:", error);
    }
  };

  // Share function
  const handleShare = async () => {
    const targetId =
      currentItineraryId ||
      (itineraryId !== "new" ? parseInt(itineraryId) : null);

    if (!targetId) {
      toast.error("Please save your itinerary first before sharing");
      return;
    }

    setIsSharing(true);
    try {
      const response = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itineraryId: targetId }),
      });

      if (!response.ok) {
        throw new Error("Failed to create share link");
      }

      const data = await response.json();
      const fullShareUrl = `${window.location.origin}${data.shareUrl}`;
      setShareUrl(fullShareUrl);
      setShowShareBox(true);
    } catch (error) {
      console.error("Error creating share:", error);
      toast.error("Failed to create share link");
    } finally {
      setIsSharing(false);
    }
  };

  // Copy share link to clipboard
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard!");
    } catch (error) {
      console.error("Error copying to clipboard:", error);
      toast.error("Failed to copy link");
    }
  };

  // Clone itinerary function for preview mode
  const handleClone = async () => {
    if (!shareData) {
      toast.error("No itinerary data to clone");
      return;
    }

    setIsCloning(true);
    try {
      // Create a new itinerary with the shared data
      const response = await fetch("/api/itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${shareData.title} (Copy)`,
          destination: shareData.destination,
          days: shareData.days,
          messages: shareData.messages,
          mapLocation: shareData.mapLocation,
        }),
      });

      if (response.status === 401) {
        // User not authenticated, redirect to login
        toast.error("Please sign in to clone this itinerary");
        router.push(`/sign-in?returnUrl=${encodeURIComponent(window.location.pathname)}`);
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to clone itinerary");
      }

      const data = await response.json();
      toast.success("Itinerary cloned successfully!");

      // Redirect to the new itinerary for editing
      router.push(`/dashboard/itinerary/${data.itinerary.id}`);
    } catch (error) {
      console.error("Error cloning itinerary:", error);
      toast.error("Failed to clone itinerary");
    } finally {
      setIsCloning(false);
    }
  };

  useEffect(() => {
    const initializeTravelPlanner = async () => {
      if (!playgroundRef.current) return;

      const playground = playgroundRef.current;

      // If in preview mode, just load the share data and return
      if (previewMode && shareData) {
        // Extract all locations from the itinerary days
        const locations = shareData.days.flatMap((day: any) =>
          day.activities.map((activity: any) => activity.location)
        );

        // For Google Maps Embed API, use the destination or first location
        // The Embed API doesn't support multiple markers with pipe-separated values
        const mapQuery = shareData.destination || locations[0] || "World";

        playground.renderMapQuery({
          location: mapQuery, // Use single location/destination for map
          itinerary: shareData.days,
        });

        // Restore chat messages in read-only mode
        if (
          shareData.messages &&
          Array.isArray(shareData.messages) &&
          shareData.messages.length > 0
        ) {
          playground.setMessages(shareData.messages);
        }
        return;
      }

      // Store the handler in a ref so it's always accessible
      mapQueryHandlerRef.current = (params: MapParams) => {
        console.log("mapQueryHandler called with:", params);
        if (playgroundRef.current) {
          playgroundRef.current.renderMapQuery(params);

          // Auto-save when itinerary is updated
          if (params.itinerary && params.itinerary.length > 0) {
            const destination =
              params.itinerary[0]?.activities[0]?.location || "Unknown";

            // Get current messages from playground
            const currentMessages = playgroundRef.current.getMessages();

            saveItinerary(
              params.itinerary,
              undefined, // title will be auto-generated
              destination,
              params.search || params.location,
              currentMessages,
            );
          }
        } else {
          console.error(
            "playgroundRef.current is null when trying to render map",
          );
        }
      };

      playground.renderMapQuery({ location: "World" });

      const [transportA, transportB] = InMemoryTransport.createLinkedPair();

      void startMcpGoogleMapServer(transportA, (params) => {
        if (mapQueryHandlerRef.current) {
          mapQueryHandlerRef.current(params);
        }
      });

      const mcpClient = await startClient(transportB);

      // Debug: List available tools from MCP server
      const toolsList = await mcpClient.listTools();
      console.log("MCP Tools available:", toolsList);
      console.log(
        "Tool schemas:",
        JSON.stringify(
          toolsList.tools.map((t) => ({
            name: t.name,
            inputSchema: t.inputSchema,
          })),
          null,
          2,
        ),
      );

      const aiChat = createAiChat(mcpClient);

      const handler = async (input: string, role: string) => {
        console.log("sendMessageHandler", input, role);

        const messageIndex = playground.addMessage("assistant", "");
        const message = [];

        message.push({
          role,
          text: input,
        });

        playground.setChatState(ChatState.GENERATING);

        playground.updateMessageContent(messageIndex, "...");

        let newCode = "";
        let thought = "";

        try {
          const res = await aiChat.sendMessageStream({ message });

          for await (const chunk of res) {
            for (const candidate of chunk.candidates ?? []) {
              for (const part of candidate.content?.parts ?? []) {
                if (part.functionCall) {
                  console.log(
                    "FUNCTION CALL:",
                    part.functionCall.name,
                    part.functionCall.args,
                  );
                }

                if (part.thought) {
                  playground.setChatState(ChatState.THINKING);
                  if (part.text) {
                    thought += part.text;
                    const parsedThought = await marked.parse(thought);
                    playground.updateMessageThinking(
                      messageIndex,
                      parsedThought,
                      true,
                    );
                    playground.scrollToTheEnd();
                  }
                } else if (part.text) {
                  playground.setChatState(ChatState.EXECUTING);
                  newCode += part.text;
                  const parsedCode = await marked.parse(newCode);
                  playground.updateMessageContent(messageIndex, parsedCode);
                  playground.scrollToTheEnd();
                }
              }
            }
          }
        } catch (error) {
          const e = error as Error & { message: string };
          console.error("GenAI SDK Error:", e.message);
          let message = e.message;
          let isOverloadError = false;

          const splitPos = e.message.indexOf("{");
          if (splitPos > -1) {
            const msgJson = e.message.substring(splitPos);
            try {
              const sdkError = JSON.parse(msgJson);
              if (sdkError.error) {
                // Check if it's a 503 overload error
                if (sdkError.error.code === 503 ||
                    sdkError.error.status === "UNAVAILABLE" ||
                    sdkError.error.message.includes("overloaded")) {
                  isOverloadError = true;
                  toast.error("Free tier is overloaded", {
                    description: "The AI model is currently overloaded. Please try again in a few moments.",
                    duration: 5000,
                  });
                  // Remove the assistant message that was added
                  playground.updateMessageContent(messageIndex, "");
                } else {
                  message = sdkError.error.message;
                  message = await marked.parse(message);
                }
              }
            } catch (parseError) {
              console.error("Unable to parse the error message:", parseError);
            }
          }

          // Only show error message in chat if it's not an overload error
          if (!isOverloadError) {
            const errorIndex = playground.addMessage("error", "");
            playground.updateMessageContent(errorIndex, message);
          }
        }

        // Hide thinking section when done
        playground.updateMessageThinking(messageIndex, thought, false);

        // If the answer was empty, show "Done"
        if (newCode.trim().length === 0) {
          playground.updateMessageContent(messageIndex, "Done");
        }

        playground.setChatState(ChatState.IDLE);
      };

      // Store the handler directly on the playground ref so it can be called
      playground.sendMessageHandler = handler;

      // Load existing itinerary if we have an ID
      if (itineraryId !== "new") {
        const id = parseInt(itineraryId);
        if (!isNaN(id)) {
          try {
            const response = await fetch(`/api/itinerary/${id}`);
            if (response.ok) {
              const data = await response.json();
              const { itinerary } = data;

              // Set the itinerary in the playground
              if (itinerary.days && itinerary.days.length > 0) {
                // Extract all locations from the itinerary days
                const locations = itinerary.days.flatMap((day: any) =>
                  day.activities.map((activity: any) => activity.location)
                );

                // For Google Maps Embed API, use the destination or first location
                // The Embed API doesn't support multiple markers with pipe-separated values
                const mapQuery = itinerary.destination || locations[0] || "World";

                playground.renderMapQuery({
                  location: mapQuery, // Use single location/destination for map
                  itinerary: itinerary.days,
                });
              }

              // Restore chat messages if they exist
              if (
                itinerary.messages &&
                Array.isArray(itinerary.messages) &&
                itinerary.messages.length > 0
              ) {
                playground.setMessages(itinerary.messages);
                console.log(
                  "Restored",
                  itinerary.messages.length,
                  "chat messages from database",
                );
              }
            }
          } catch (error) {
            console.error("Error loading itinerary:", error);
          }
        }
      }

      // Set input field with initial prompt or example
      if (initialPrompt) {
        playground.setInputField(initialPrompt);

        // Auto-send the prompt after a short delay to ensure everything is initialized
        if (!hasAutoSentPrompt.current) {
          hasAutoSentPrompt.current = true;
          setTimeout(() => {
            if (playground.sendMessageHandler) {
              playground.sendMessageHandler(initialPrompt, "user");
            }
          }, 500);
        }
      } else {
        playground.setInputField(
          EXAMPLE_PROMPTS[Math.floor(Math.random() * EXAMPLE_PROMPTS.length)],
        );
      }
    };

    initializeTravelPlanner();
  }, [initialPrompt, itineraryId, previewMode, shareData]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading itinerary...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen from-background via-background to-muted/30 flex flex-col relative">
      {/* Main Content */}
      <div className="flex-1 flex">
        <Playground ref={playgroundRef} readOnly={previewMode} />
      </div>

      {/* Floating Header over Map */}
      <div className="absolute top-4 right-4 z-50 pointer-events-none">
        <div className="bg-card/90 backdrop-blur-md border border-border/50 rounded-full shadow-lg pointer-events-auto">
          <div className="flex items-center gap-2 px-4 py-2">
            {!previewMode && (
              <>
                <button
                  onClick={() => router.push("/dashboard")}
                  className="p-1.5 hover:bg-muted/50 rounded-full transition-colors"
                  title="Back to Dashboard"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-4 h-4 text-foreground"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 19l-7-7m0 0l7-7m-7 7h18"
                    />
                  </svg>
                </button>
                <div className="h-4 w-px bg-border/50"></div>
              </>
            )}
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-primary/10 rounded-full">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-3.5 h-3.5 text-primary"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                  />
                </svg>
              </div>
              <span className="text-sm font-semibold text-foreground">
                {previewMode ? "Shared Itinerary" : "Travel Planner"}
              </span>
            </div>
            {previewMode ? (
              <>
                <div className="h-4 w-px bg-border/50"></div>
                <button
                  onClick={handleClone}
                  disabled={isCloning}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-full transition-colors text-sm font-medium disabled:opacity-50"
                  title="Clone this itinerary to edit"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-3.5 h-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                  <span>{isCloning ? "Cloning..." : "Clone to Edit"}</span>
                </button>
              </>
            ) : (
              <>
                <div className="h-4 w-px bg-border/50"></div>
                {currentItineraryId && (
                  <>
                    <button
                      onClick={handleShare}
                      disabled={isSharing}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-secondary-foreground rounded-full transition-colors text-sm font-medium disabled:opacity-50"
                      title="Share Itinerary"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-3.5 h-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                        />
                      </svg>
                      <span>{isSharing ? "Sharing..." : "Share"}</span>
                    </button>
                    <div className="h-4 w-px bg-border/50"></div>
                  </>
                )}
                  <button
                    onClick={() => router.push("/dashboard/itinerary")}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-full transition-colors text-sm font-medium"
                    title="Create New Itinerary"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-3.5 h-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 4v16m8-8H4"
                      />
                    </svg>
                    <span>New</span>
                  </button>
                </>
              )}
          </div>
        </div>
      </div>

      {/* Share Link Floating Box */}
      {showShareBox && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          onClick={() => setShowShareBox(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5 text-primary"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                  />
                </svg>
                Share Itinerary
              </h3>
              <button
                onClick={() => setShowShareBox(false)}
                className="p-1 hover:bg-muted rounded-full transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5 text-muted-foreground"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <p className="text-sm text-muted-foreground mb-4">
              Anyone with this link can view your itinerary
            </p>

            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg border border-border mb-4">
              <input
                type="text"
                value={shareUrl}
                readOnly
                className="flex-1 bg-transparent text-sm text-foreground outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleCopyLink}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
                Copy Link
              </button>
              <button
                onClick={() => setShowShareBox(false)}
                className="px-4 py-2 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

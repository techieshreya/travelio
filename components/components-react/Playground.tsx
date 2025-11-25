"use client";

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

import {
  type SavedState,
  type ItineraryDay,
  type Message,
  ChatState,
  saveToLocalStorage,
  loadFromLocalStorage,
  clearLocalStorage,
  EXAMPLE_PROMPTS,
} from "@/lib/playgroundUtils";
import { MapParams } from "../main/mcp_maps_server";
import { TransportModal } from "@/components/transport-modal";

const ICON_BUSY = (
  <svg
    className="animate-spin"
    xmlns="http://www.w3.org/2000/svg"
    height="24px"
    viewBox="0 -960 960 960"
    width="24px"
    fill="currentColor"
  >
    <path d="M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-155.5t86-127Q252-817 325-848.5T480-880q17 0 28.5 11.5T520-840q0 17-11.5 28.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160q133 0 226.5-93.5T800-480q0-17 11.5-28.5T840-520q17 0 28.5 11.5T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480-80Z" />
  </svg>
);

const ICON_DOWNLOAD = (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    height="18px"
    viewBox="0 -960 960 960"
    width="18px"
    fill="currentColor"
  >
    <path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z" />
  </svg>
);

interface PlaygroundProps {
  sendMessageHandler?: (msg: string, role: string) => Promise<void>;
  readOnly?: boolean;
  disablePersistence?: boolean;
}

export interface PlaygroundRef {
  renderMapQuery: (params: MapParams) => void;
  setInputField: (message: string) => void;
  addMessage: (role: string, message: string) => number;
  updateMessageContent: (index: number, content: string) => void;
  updateMessageThinking: (
    index: number,
    thinking: string,
    show: boolean,
  ) => void;
  scrollToTheEnd: () => void;
  setChatState: (state: ChatState) => void;
  getMessages: () => Array<{ role: string; content: string }>;
  setMessages: (messages: Array<{ role: string; content: string }>) => void;
  sendMessageHandler?: (msg: string, role: string) => Promise<void>;
}

/**
 * Playground component for travel planning.
 */
const Playground = forwardRef<PlaygroundRef, PlaygroundProps>(
  ({ sendMessageHandler, readOnly = false, disablePersistence = false }, ref) => {
    const [chatState, setChatStateInternal] = useState<ChatState>(
      ChatState.IDLE,
    );
    const [isPlanOpen, setIsPlanOpen] = useState(false);
    const [inputMessage, setInputMessage] = useState("");
    const [messages, setMessages] = useState<Message[]>([]);
    const [itinerary, setItinerary] = useState<ItineraryDay[]>([]);
    const [mapSrc, setMapSrc] = useState<string>("about:blank");
    const [transportModal, setTransportModal] = useState<{
      isOpen: boolean;
      origin: string;
      destination: string;
    }>({
      isOpen: false,
      origin: "",
      destination: "",
    });

    const anchorRef = useRef<HTMLDivElement>(null);
    const planRef = useRef<HTMLDivElement>(null);
    const exportButtonRef = useRef<HTMLButtonElement>(null);
    const messageElementsRef = useRef<HTMLDivElement[]>([]);
    const handlerRef = useRef<
      ((msg: string, role: string) => Promise<void>) | undefined
    >(sendMessageHandler);
    const messageCountRef = useRef<number>(0);

    // Update handlerRef when sendMessageHandler prop changes
    useEffect(() => {
      handlerRef.current = sendMessageHandler;
    }, [sendMessageHandler]);

    // Load saved state on mount
    useEffect(() => {
      if (disablePersistence) return;

      const savedState = loadFromLocalStorage();
      if (savedState) {
        // Restore messages with proper roles - handle backward compatibility
        const restoredMessages = savedState.messages.map((savedMsg) => {
          let role = "user";
          let content = "";

          if (typeof savedMsg === "string") {
            // Old format - assume user message
            content = savedMsg;
          } else {
            // New format with role and content
            role = savedMsg.role || "user";
            content = savedMsg.content || "";
          }

          return { role, content, thinking: "", showThinking: false };
        });

        setMessages(restoredMessages);
        messageCountRef.current = restoredMessages.length;

        // Restore itinerary - ensure proper typing
        const restoredItinerary = savedState.itinerary.map((day) => ({
          day: day.day || 1,
          title: day.title || "Untitled Day",
          activities:
            day.activities?.map((activity) => ({
              location: activity.location || "",
              description: activity.description || "",
              time: activity.time,
            })) || [],
        })) as ItineraryDay[];

        setItinerary(restoredItinerary);
        setInputMessage(savedState.inputMessage);

        // If we have an itinerary, don't open modal on load
        if (restoredItinerary.length > 0) {
          setIsPlanOpen(false);
        }
      }
    }, [disablePersistence]);

    // Save state whenever it changes
    useEffect(() => {
      if (disablePersistence) return;

      const state: SavedState = {
        messages,
        itinerary,
        inputMessage,
        timestamp: Date.now(),
      };
      saveToLocalStorage(state);
    }, [messages, itinerary, inputMessage, disablePersistence]);

    const scrollToTheEnd = useCallback(() => {
      if (anchorRef.current) {
        anchorRef.current.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
    }, []);

    const renderMapQuery = useCallback((params: MapParams) => {
      console.log("renderMapQuery called with params:", params);
      const MAPS_API_KEY = "AIzaSyC7c1m_Jyz3uw6lbIQUNuH3e6o0NKc_8hk";
      let src = "";

      if (params.location === "") {
        setMapSrc("about:blank");
        setItinerary([]);
        setIsPlanOpen(false);
        return;
      }

      if (params.itinerary) {
        console.log("Setting itinerary with", params.itinerary.length, "days");
        const newItinerary = params.itinerary.map((day) => ({
          day: day.day || 1,
          title: day.title || "Untitled Day",
          activities:
            day.activities?.map((activity) => ({
              location: activity.location || "",
              description: activity.description || "",
              time: activity.time,
            })) || [],
        })) as ItineraryDay[];
        setItinerary(newItinerary);
        setIsPlanOpen(true);
        console.log("Itinerary state updated and modal opened");
      }

      if (params.location) {
        src = `https://www.google.com/maps/embed/v1/place?key=${MAPS_API_KEY}&q=${encodeURIComponent(params.location)}`;
      } else if (params.origin && params.destination) {
        src = `https://www.google.com/maps/embed/v1/directions?key=${MAPS_API_KEY}&origin=${encodeURIComponent(params.origin)}&destination=${encodeURIComponent(params.destination)}`;
      } else if (params.search) {
        // Handle pipe-separated locations from MCP tool
        // Extract all locations from pipe-separated string
        const locations = params.search.split('|').map(loc => loc.trim()).filter(Boolean);

        if (locations.length > 0) {
          // Try to determine the general area/city from the locations
          // Use the last location as it often contains the city/area name
          // (e.g., "DUMBO, Brooklyn" or "Greenwich Village")
          let mapQuery = locations[locations.length - 1];

          // If the last location contains a comma, extract the area after it
          // (e.g., "DUMBO, Brooklyn" -> "Brooklyn")
          const parts = mapQuery.split(',');
          if (parts.length > 1) {
            mapQuery = parts[parts.length - 1].trim();
          }

          src = `https://www.google.com/maps/embed/v1/place?key=${MAPS_API_KEY}&q=${encodeURIComponent(mapQuery)}`;
          console.log(`Setting map to show area: ${mapQuery} (from ${locations.length} locations)`);
        }
      }

      if (src) {
        setMapSrc(src);
        console.log("Map src updated");
      }
    }, []);

    const setInputField = useCallback((message: string) => {
      setInputMessage(message.trim());
    }, []);

    const addMessage = useCallback(
      (role: string, message: string) => {
        const newMessage: Message = {
          role: role.trim(),
          content: message,
          thinking: "",
          showThinking: false,
        };

        // Get the index BEFORE adding the message using the ref
        const newIndex = messageCountRef.current;

        setMessages((prev) => {
          const newMessages = [...prev, newMessage];
          return newMessages;
        });

        // Increment the ref immediately so the next call gets the correct index
        messageCountRef.current = newIndex + 1;

        setTimeout(scrollToTheEnd, 0);

        // Return the index of the newly added message
        return newIndex;
      },
      [scrollToTheEnd],
    );

    const updateMessageContent = useCallback(
      (index: number, content: string) => {
        setMessages((prev) => {
          const newMessages = [...prev];
          if (newMessages[index]) {
            newMessages[index] = { ...newMessages[index], content };
          }
          return newMessages;
        });
      },
      [],
    );

    const updateMessageThinking = useCallback(
      (index: number, thinking: string, show: boolean) => {
        setMessages((prev) => {
          const newMessages = [...prev];
          if (newMessages[index]) {
            newMessages[index] = {
              ...newMessages[index],
              thinking,
              showThinking: show,
            };
          }
          return newMessages;
        });
      },
      [],
    );

    const setChatState = useCallback((state: ChatState) => {
      setChatStateInternal(state);
    }, []);

    const sendMessageAction = useCallback(
      async (message?: string, role?: string) => {
        if (chatState !== ChatState.IDLE) return;

        setChatStateInternal(ChatState.GENERATING);

        let msg = "";
        if (message) {
          msg = message.trim();
        } else {
          // get message and empty the field
          msg = inputMessage.trim();
          setInputMessage("");
        }

        if (msg.length === 0) {
          setChatStateInternal(ChatState.IDLE);
          return;
        }

        const msgRole = role ? role.toLowerCase() : "user";

        if (msgRole === "user" && msg) {
          addMessage(msgRole, msg);
        }

        // Use the handler from handlerRef (which gets updated externally or via props)
        if (handlerRef.current) {
          await handlerRef.current(msg, msgRole);
        }

        setChatStateInternal(ChatState.IDLE);
      },
      [chatState, inputMessage, addMessage],
    );

    const inputKeyDownAction = useCallback(
      (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          sendMessageAction();
        }
      },
      [sendMessageAction],
    );

    const focusOnLocation = useCallback(
      (location: string) => {
        if (!location) return;
        setIsPlanOpen(false); // Close the modal to see the map
        renderMapQuery({ location });
      },
      [renderMapQuery],
    );

    const resetSession = useCallback(() => {
      if (
        confirm(
          "Are you sure you want to reset the session? This will clear all chat history and map data.",
        )
      ) {
        // Clear localStorage
        clearLocalStorage();

        // Clear current state
        setMessages([]);
        setItinerary([]);
        setInputMessage("");
        setIsPlanOpen(false);
        setChatStateInternal(ChatState.IDLE);
        messageCountRef.current = 0; // Reset message counter

        // Clear map
        renderMapQuery({ location: "World" });

        // Set a default example prompt
        setInputField(
          EXAMPLE_PROMPTS[Math.floor(Math.random() * EXAMPLE_PROMPTS.length)],
        );
      }
    }, [renderMapQuery, setInputField]);

    const exportToPDF = useCallback(async () => {
      const planElement = planRef.current;
      if (!planElement) {
        console.error("Plan element not found");
        return;
      }

      const exportButton = exportButtonRef.current;
      if (exportButton) {
        exportButton.disabled = true;
        exportButton.innerHTML = "Exporting...";
      }

      try {
        const canvas = await html2canvas(planElement as HTMLElement, {
          scale: 2,
          useCORS: true,
        });

        const imgData = canvas.toDataURL("image/png");
        const pdf = new jsPDF({
          orientation: "p",
          unit: "mm",
          format: "a4",
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const ratio = canvasWidth / canvasHeight;
        const imgHeight = pdfWidth / ratio;
        const pdfHeight = pdf.internal.pageSize.getHeight();
        let heightLeft = imgHeight;
        let position = 0;

        pdf.addImage(imgData, "PNG", 0, position, pdfWidth, imgHeight);
        heightLeft -= pdfHeight;

        while (heightLeft > 0) {
          position = -heightLeft;
          pdf.addPage();
          pdf.addImage(imgData, "PNG", 0, position, pdfWidth, imgHeight);
          heightLeft -= pdfHeight;
        }
        pdf.save("trip-itinerary.pdf");
      } catch (error) {
        console.error("Failed to export PDF:", error);
      } finally {
        if (exportButton) {
          exportButton.disabled = false;
          exportButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="18px" fill="currentColor"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg> Export PDF`;
        }
      }
    }, []);

    // Expose methods via ref
    const getMessages = useCallback(() => {
      return messages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));
    }, [messages]);

    const setMessagesFromExternal = useCallback(
      (newMessages: Array<{ role: string; content: string }>) => {
        const formattedMessages = newMessages.map((msg) => ({
          role: msg.role,
          content: msg.content,
          thinking: "",
          showThinking: false,
        }));
        setMessages(formattedMessages);
        messageCountRef.current = formattedMessages.length;
      },
      [],
    );

    useImperativeHandle(
      ref,
      () => ({
        renderMapQuery,
        setInputField,
        addMessage,
        updateMessageContent,
        updateMessageThinking,
        scrollToTheEnd,
        setChatState,
        getMessages,
        setMessages: setMessagesFromExternal,
        get sendMessageHandler() {
          return handlerRef.current;
        },
        set sendMessageHandler(handler) {
          handlerRef.current = handler;
        },
      }),
      [
        renderMapQuery,
        setInputField,
        addMessage,
        updateMessageContent,
        updateMessageThinking,
        scrollToTheEnd,
        setChatState,
        getMessages,
        setMessagesFromExternal,
      ],
    );

    const renderPlanModal = () => {
      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50">
          <div className="bg-card border border-border/50 w-[90vw] h-[90vh] max-w-[1200px] rounded-xl relative flex flex-col shadow-2xl overflow-hidden backdrop-blur-sm">
            <div className="p-6 border-b border-border/50 flex justify-between items-center flex-shrink-0 bg-card/80 backdrop-blur-sm">
              <h2 className="text-2xl font-semibold text-foreground flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-6 h-6 text-primary"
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
                Trip Itinerary
              </h2>
              <div className="flex items-center gap-4">
                <button
                  ref={exportButtonRef}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground border-none rounded-full px-4 py-2 cursor-pointer text-sm font-medium transition-colors duration-200 flex items-center gap-2 disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed"
                  onClick={exportToPDF}
                >
                  {ICON_DOWNLOAD} Export PDF
                </button>
                <button
                  className="bg-transparent border-none text-3xl leading-none cursor-pointer text-muted-foreground p-0 m-0 -mx-1 hover:text-foreground transition-colors"
                  onClick={() => setIsPlanOpen(false)}
                >
                  &times;
                </button>
              </div>
            </div>
            <div
              id="plan"
              ref={planRef}
              className="flex-1 overflow-auto p-6 bg-background/50"
            >
              {itinerary.length === 0 ? (
                <div className="text-center py-12">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4"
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
                  <p className="text-muted-foreground">
                    Ask travel chat to create a plan, and your detailed
                    itinerary will appear here.
                  </p>
                </div>
              ) : (
                itinerary.map((day, dayIndex) => (
                  <div key={dayIndex} className="mb-8">
                    <h3 className="text-2xl font-semibold text-foreground mb-6 pb-2 border-b-2 border-primary inline-block">
                      Day {day.day}: {day.title}
                    </h3>
                    <div className="relative pl-6 border-l-2 border-border/50">
                      {day.activities.map((activity, activityIndex) => (
                        <div key={activityIndex}>
                          <div
                            className="relative flex mb-3 cursor-pointer transition-all duration-200 ease-in-out hover:translate-x-1"
                            onClick={() => focusOnLocation(activity.location)}
                          >
                            <div className="absolute -left-[32px] top-1 w-4 h-4 rounded-full bg-primary border-2 border-background shadow-sm"></div>
                            <div className="bg-card/60 border border-border/50 backdrop-blur-sm p-4 rounded-lg flex-1 transition-all duration-200 ease-in-out hover:shadow-md hover:border-primary/50">
                              <div className="flex justify-between items-center mb-2 flex-wrap gap-2">
                                <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-semibold flex-shrink-0">
                                  {activity.time || ""}
                                </span>
                                <span className="font-bold text-lg text-foreground text-right flex-grow-1">
                                  {activity.location}
                                </span>
                              </div>
                              <div className="text-muted-foreground text-sm leading-relaxed">
                                {activity.description}
                              </div>
                            </div>
                          </div>

                          {/* Transport button between activities */}
                          {activityIndex < day.activities.length - 1 && (
                            <div className="relative flex mb-3 -my-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTransportModal({
                                    isOpen: true,
                                    origin: activity.location,
                                    destination: day.activities[activityIndex + 1].location,
                                  });
                                }}
                                className="mx-auto px-3 py-1.5 text-xs font-medium text-primary hover:text-primary-foreground bg-primary/10 hover:bg-primary border border-primary/20 hover:border-primary rounded-full transition-all duration-200 flex items-center gap-1.5 shadow-sm hover:shadow-md z-10"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-3.5 w-3.5"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M13 7l5 5m0 0l-5 5m5-5H6"
                                  />
                                </svg>
                                View Transport
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      );
    };

    return (
      <div className="border-t border-border/50 h-screen flex flex-row flex-1 from-background via-background to-muted/30">
        <div className="flex flex-col flex-shrink-0 w-[500px] overflow-hidden border-r border-border/50 bg-card/40 backdrop-blur-sm">
          <div className="flex justify-between items-center p-4 border-b border-border/50 flex-shrink-0 bg-card/60 backdrop-blur-sm sticky top-0 z-10">
            <h3 className="m-0 font-medium text-lg text-foreground flex items-center gap-2">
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
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
              Travel Chat
            </h3>
            <div className="flex items-center gap-2">
              {itinerary.length > 0 && (
                <button
                  className="bg-primary hover:bg-primary/90 text-primary-foreground border-none rounded-full px-3 py-1.5 cursor-pointer text-sm font-medium transition-colors duration-200"
                  onClick={() => setIsPlanOpen(true)}
                >
                  View Plan
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-auto flex flex-col gap-5 p-4 pt-6 bg-background/50">
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex flex-col gap-2 p-4 rounded-2xl max-w-[85%] break-words shadow-sm ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground self-end rounded-br-md"
                      : msg.role === "assistant"
                        ? "bg-card border border-border/50 text-foreground self-start rounded-bl-md backdrop-blur-sm"
                        : msg.role === "system-ask"
                          ? "bg-transparent text-foreground border-2 border-border self-end rounded-br-md"
                          : "bg-destructive text-destructive-foreground self-start rounded-bl-md"
                  }`}
                  ref={(el) => {
                    if (el) messageElementsRef.current[index] = el;
                  }}
                >
                  {msg.thinking && (
                    <details
                      className={`bg-muted/50 text-foreground rounded-xl p-3 mt-1.5 border border-border/30 ${msg.showThinking ? "" : "hidden"}`}
                      open={msg.showThinking}
                    >
                      <summary className="cursor-pointer font-medium">
                        Thinking...
                      </summary>
                      <div dangerouslySetInnerHTML={{ __html: msg.thinking }} />
                    </details>
                  )}
                  <div
                    className="text-sm leading-6"
                    dangerouslySetInnerHTML={{ __html: msg.content }}
                  />
                </div>
              ))}
              <div id="anchor" ref={anchorRef}></div>
            </div>

            <div className="flex flex-col">
              <div
                id="chatStatus"
                className={`bg-muted/80 border-t border-border/50 p-3 flex items-center justify-start content-center flex-row flex-wrap font-medium text-sm text-foreground ${chatState === ChatState.IDLE ? "hidden" : ""}`}
              >
                {chatState === ChatState.GENERATING && (
                  <>
                    <span className="text-primary">{ICON_BUSY}</span>{" "}
                    <span className="ml-2">Generating...</span>
                  </>
                )}
                {chatState === ChatState.THINKING && (
                  <>
                    <span className="text-primary">{ICON_BUSY}</span>{" "}
                    <span className="ml-2">Thinking...</span>
                  </>
                )}
                {chatState === ChatState.EXECUTING && (
                  <>
                    <span className="text-primary">{ICON_BUSY}</span>{" "}
                    <span className="ml-2">Executing...</span>
                  </>
                )}
              </div>
              {!readOnly && (
                <div className="flex p-4 border-t border-border/50 h-20 bg-card/60 backdrop-blur-sm">
                  <input
                    type="text"
                    id="messageInput"
                    className="flex-grow px-4 py-2 border border-border/50 rounded-full mr-3 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary placeholder:text-muted-foreground"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={inputKeyDownAction}
                    placeholder="Type your message..."
                    autoComplete="off"
                  />
                  <button
                    id="sendButton"
                    className={`p-2 h-12 bg-primary text-primary-foreground border-none rounded-full cursor-pointer text-sm transition-colors duration-200 flex aspect-square items-center justify-center hover:bg-primary/90 ${
                      chatState !== ChatState.IDLE
                        ? "bg-muted text-muted-foreground cursor-not-allowed hover:bg-muted"
                        : ""
                    }`}
                    onClick={() => sendMessageAction()}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      height="30px"
                      viewBox="0 -960 960 960"
                      width="30px"
                      fill="currentColor"
                    >
                      <path d="M120-160v-240l320-80-320-80v-240l760 320-760 320Z" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          <iframe
            className="w-full h-full border-0 outline-0 shadow-none m-0 p-0 bg-transparent flex-1"
            src={mapSrc || undefined}
            allowFullScreen={true}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        {isPlanOpen && renderPlanModal()}
        <TransportModal
          isOpen={transportModal.isOpen}
          onClose={() => setTransportModal({ isOpen: false, origin: "", destination: "" })}
          origin={transportModal.origin}
          destination={transportModal.destination}
        />
      </div>
    );
  },
);

Playground.displayName = "Playground";

export default Playground;

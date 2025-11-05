"use client";

import { useEffect, useRef } from 'react'
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { type Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { GoogleGenAI, mcpToTool } from '@google/genai';
import Playground, { type PlaygroundRef } from '@/components/components-react/Playground';
import { ChatState, marked, EXAMPLE_PROMPTS } from '@/lib/playgroundUtils';
import { startMcpGoogleMapServer, type MapParams } from '@/components/main/mcp_maps_server';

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
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction: SYSTEM_INSTRUCTIONS,
      tools: [mcpToTool(mcpClient)],
    },
  });
}

export default function TravelPlanner() {
  const playgroundRef = useRef<PlaygroundRef>(null);
  const mapQueryHandlerRef = useRef<((params: MapParams) => void) | null>(null);

  useEffect(() => {
    const initializeTravelPlanner = async () => {
      if (!playgroundRef.current) return;

      const playground = playgroundRef.current;

      // Store the handler in a ref so it's always accessible
      mapQueryHandlerRef.current = (params: MapParams) => {
        console.log('mapQueryHandler called with:', params);
        if (playgroundRef.current) {
          playgroundRef.current.renderMapQuery(params);
        } else {
          console.error('playgroundRef.current is null when trying to render map');
        }
      };

      playground.renderMapQuery({ location: 'World' });

      const [transportA, transportB] = InMemoryTransport.createLinkedPair();

      void startMcpGoogleMapServer(transportA, (params) => {
        if (mapQueryHandlerRef.current) {
          mapQueryHandlerRef.current(params);
        }
      });

      const mcpClient = await startClient(transportB);

      // Debug: List available tools from MCP server
      const toolsList = await mcpClient.listTools();
      console.log('MCP Tools available:', toolsList);
      console.log('Tool schemas:', JSON.stringify(toolsList.tools.map(t => ({
        name: t.name,
        inputSchema: t.inputSchema
      })), null, 2));

      const aiChat = createAiChat(mcpClient);

      const handler = async (
        input: string,
        role: string,
      ) => {
        console.log('sendMessageHandler', input, role);

        const messageIndex = playground.addMessage('assistant', '');
        const message = [];

        message.push({
          role,
          text: input,
        });

        playground.setChatState(ChatState.GENERATING);

        playground.updateMessageContent(messageIndex, '...');

        let newCode = '';
        let thought = '';

        try {
          const res = await aiChat.sendMessageStream({ message });

          for await (const chunk of res) {
            for (const candidate of chunk.candidates ?? []) {
              for (const part of candidate.content?.parts ?? []) {
                if (part.functionCall) {
                  console.log('FUNCTION CALL:', part.functionCall.name, part.functionCall.args);
                }

                if (part.thought) {
                  playground.setChatState(ChatState.THINKING);
                  if (part.text) {
                    thought += part.text;
                    const parsedThought = await marked.parse(thought);
                    playground.updateMessageThinking(messageIndex, parsedThought, true);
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
          console.error('GenAI SDK Error:', e.message);
          let message = e.message;
          const splitPos = e.message.indexOf('{');
          if (splitPos > -1) {
            const msgJson = e.message.substring(splitPos);
            try {
              const sdkError = JSON.parse(msgJson);
              if (sdkError.error) {
                message = sdkError.error.message;
                message = await marked.parse(message);
              }
            } catch (parseError) {
              console.error('Unable to parse the error message:', parseError);
            }
          }
          const errorIndex = playground.addMessage('error', '');
          playground.updateMessageContent(errorIndex, message);
        }

        // Hide thinking section when done
        playground.updateMessageThinking(messageIndex, thought, false);

        // If the answer was empty, show "Done"
        if (newCode.trim().length === 0) {
          playground.updateMessageContent(messageIndex, 'Done');
        }

        playground.setChatState(ChatState.IDLE);
      };

      // Store the handler directly on the playground ref so it can be called
      playground.sendMessageHandler = handler;

      playground.setInputField(
        EXAMPLE_PROMPTS[Math.floor(Math.random() * EXAMPLE_PROMPTS.length)],
      );
    };

    initializeTravelPlanner();
  }, []);

  return <Playground ref={playgroundRef} />
}

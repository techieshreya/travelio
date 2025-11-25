"use client";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { type Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { GoogleGenAI, mcpToTool } from '@google/genai';
import { createRoot } from 'react-dom/client';
import Playground, { type PlaygroundRef } from './Playground';
import React from 'react';
import { startMcpGoogleMapServer } from "../main/mcp_maps_server";
import { ChatState, EXAMPLE_PROMPTS, marked } from "@/lib/playgroundUtils";

/* --------- */


async function startClient(transport: Transport) {
  const client = new Client({ name: "AI Studio", version: "1.0.0" });
  await client.connect(transport);
  return client;
}

/* ------------ */


const SYSTEM_INSTRUCTIONS = `You are an expert travel planner named as travel chat you are not gemini. Your goal is to create a detailed itinerary based on the user's request.
When asked to create a plan, you MUST use the \`display_itinerary_on_map\` function to show the locations on the map.
The itinerary must be structured as a list of days. Each day should have a day number, a title, and a list of activities. Each activity must include a location, a detailed description, and an optional time (e.g., "9:00 AM").
First, generate the itinerary and explain it to the user in a clear, day-by-day format in the chat.
Then, call the \`display_itinerary_on_map\` tool with the structured itinerary data to display it on the map.
If the user asks to clear the plan, use the 'clear_map' tool.`;

const ai = new GoogleGenAI({
  apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY,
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

document.addEventListener('DOMContentLoaded', async () => {
  const rootElement = document.querySelector('#root')! as HTMLElement;

  let playgroundRef: PlaygroundRef | null = null;

  const App = () => {
    const [sendMessageHandler, setSendMessageHandler] = React.useState<((msg: string, role: string) => Promise<void>) | undefined>();

    React.useEffect(() => {
      const initializeTravelPlanner = async () => {
        if (!playgroundRef) return;

        const playground = playgroundRef;

        playground.renderMapQuery({ location: 'World' });

        const [transportA, transportB] = InMemoryTransport.createLinkedPair();

        void startMcpGoogleMapServer(transportA, (params) => {
          playground.renderMapQuery(params);
        });

        const mcpClient = await startClient(transportB);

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

        setSendMessageHandler(() => handler);

        playground.setInputField(
          EXAMPLE_PROMPTS[Math.floor(Math.random() * EXAMPLE_PROMPTS.length)],
        );
      };

      initializeTravelPlanner();
    }, []);

    return React.createElement(Playground, {
      ref: (ref: PlaygroundRef) => { playgroundRef = ref; },
      sendMessageHandler,
    });
  };

  const root = createRoot(rootElement);
  root.render(React.createElement(App));
});

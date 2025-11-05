/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import hljs from 'highlight.js';
import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';

/** localStorage utility functions for saving/loading chat and map state */
export interface SavedMessage {
  role: string;
  content: string;
}

export interface SavedState {
  messages: SavedMessage[];
  itinerary: {
    day?: number;
    title?: string;
    activities?: {
      time?: string;
      location?: string;
      description?: string;
    }[];
  }[];
  inputMessage: string;
  timestamp: number;
}

const STORAGE_KEY = 'travel-chat-session';

export function saveToLocalStorage(state: SavedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Failed to save to localStorage:', error);
  }
}

export function loadFromLocalStorage(): SavedState | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (error) {
    console.warn('Failed to load from localStorage:', error);
  }
  return null;
}

export function clearLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Failed to clear localStorage:', error);
  }
}

export const EXAMPLE_PROMPTS = [
  'Plan a 3-day trip to Paris for a couple interested in art and food.',
  'I have one day in Tokyo, what should I see?',
  'Create a 5-day road trip itinerary for the Pacific Coast Highway.',
  "What's a good 2-day itinerary for exploring Rome's ancient history?",
  "I'm in New York for 48 hours on a budget. What's a good plan?",
  "Show me a 4-day whiskey tour itinerary in Scotland.",
  "Let's plan a week-long family-friendly trip to Costa Rica focusing on nature.",
  "Clear the current plan."
];

/** Markdown formatting function with syntax highlighting */
export const marked = new Marked(
  markedHighlight({
    async: true,
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      const language = hljs.getLanguage(lang) ? lang : 'plaintext';
      return hljs.highlight(code, { language }).value;
    },
  }),
);

/**
 * Chat state enum to manage the current state of the chat interface.
 */
export enum ChatState {
  IDLE,
  GENERATING,
  THINKING,
  EXECUTING,
}

/**
 * Chat role enum to manage the current role of the message.
 */
export enum ChatRole {
  USER,
  ASSISTANT,
  SYSTEM,
}

export interface ItineraryActivity {
  location: string;
  description: string;
  time?: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  activities: ItineraryActivity[];
}

export interface Message {
  role: string;
  content: string;
  thinking?: string;
  showThinking?: boolean;
}


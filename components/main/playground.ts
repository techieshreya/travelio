"use client";

import hljs from 'highlight.js';
import {html, LitElement} from 'lit';
import {customElement, query, state} from 'lit/decorators.js';
import {classMap} from 'lit/directives/class-map.js';
import {Marked} from 'marked';
import {markedHighlight} from 'marked-highlight';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

import {type MapParams} from './mcp_maps_server';

/** localStorage utility functions for saving/loading chat and map state */
interface SavedMessage {
  role: string;
  content: string;
}

interface SavedState {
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

function saveToLocalStorage(state: SavedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Failed to save to localStorage:', error);
  }
}

function loadFromLocalStorage(): SavedState | null {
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

function clearLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Failed to clear localStorage:', error);
  }
}

const EXAMPLE_PROMPTS = [
  'Plan a 3-day trip to Paris for a couple interested in art and food.',
  'I have one day in Tokyo, what should I see?',
  'Create a 5-day road trip itinerary for the Pacific Coast Highway.',
  "What's a good 2-day itinerary for exploring Rome's ancient history?",
  "I'm in New York for 48 hours on a budget. What's a good plan?",
  "Show me a 4-day whiskey tour itinerary in Scotland.",
  "Let's plan a week-long family-friendly trip to Costa Rica focusing on nature.",
  "Clear the current plan."
];

/** Markdown formatting function with syntax hilighting */
export const marked = new Marked(
  markedHighlight({
    async: true,
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight(code, lang, info) {
      const language = hljs.getLanguage(lang) ? lang : 'plaintext';
      return hljs.highlight(code, {language}).value;
    },
  }),
);

const ICON_BUSY = html`<svg
  class="rotating"
  xmlns="http://www.w3.org/2000/svg"
  height="24px"
  viewBox="0 -960 960 960"
  width="24px"
  fill="currentColor">
  <path
    d="M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-155.5t86-127Q252-817 325-848.5T480-880q17 0 28.5 11.5T520-840q0 17-11.5 28.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160q133 0 226.5-93.5T800-480q0-17 11.5-28.5T840-520q17 0 28.5 11.5T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480-80Z" />
</svg>`;

const ICON_DOWNLOAD = html`<svg
  xmlns="http://www.w3.org/2000/svg"
  height="18px"
  viewBox="0 -960 960 960"
  width="18px"
  fill="currentColor">
  <path
    d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z" />
</svg>`;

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

interface ItineraryActivity {
  location: string;
  description: string;
  time?: string;
}

interface ItineraryDay {
  day: number;
  title: string;
  activities: ItineraryActivity[];
}

/**
 * Playground component for p5js.
 */

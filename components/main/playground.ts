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
@customElement('gdm-playground')
export class Playground extends LitElement {
  @query('#anchor') anchor?: HTMLDivElement;
  // Fix: Use the Lit @query decorator to get references to elements in the
  // component's template. This is the idiomatic Lit approach and resolves the
  // TypeScript error where `querySelector` was not found on the component type.
  @query('#plan') private planElement?: HTMLElement;
  @query('.export-pdf-button') private exportButton?: HTMLButtonElement;

  @state() chatState = ChatState.IDLE;
  @state() isRunning = true;
  @state() isPlanOpen = false;
  @state() inputMessage = '';
  @state() messages: HTMLElement[] = [];
  @state() itinerary: ItineraryDay[] = [];

  private readonly previewFrame: HTMLIFrameElement =
    document.createElement('iframe');

  sendMessageHandler?: CallableFunction;

  constructor() {
    super();
    this.previewFrame.classList.add('preview-iframe');
    this.previewFrame.setAttribute('allowTransparency', 'true');
    this.previewFrame.setAttribute('allowfullscreen', 'true');
    this.previewFrame.setAttribute('loading', 'lazy');
    this.previewFrame.setAttribute(
      'referrerpolicy',
      'no-referrer-when-downgrade',
    );

    // Load saved state on initialization
    this.loadSavedState();
  }

  /** Disable shadow DOM */
  createRenderRoot() {
    return this;
  }

  setChatState(state: ChatState) {
    this.chatState = state;
    this.saveState();
  }

  private loadSavedState() {
    const savedState = loadFromLocalStorage();
    if (savedState) {
      // Restore messages with proper roles - handle backward compatibility
      this.messages = savedState.messages.map(savedMsg => {
        const div = document.createElement('div');
        div.classList.add('turn');

        // Handle both old format (string) and new format (SavedMessage object)
        let role = 'user';
        let content = '';

        if (typeof savedMsg === 'string') {
          // Old format - assume user message
          content = savedMsg;
        } else {
          // New format with role and content
          role = savedMsg.role || 'user';
          content = savedMsg.content || '';
        }

        div.classList.add(`role-${role}`);

        const text = document.createElement('div');
        text.className = 'text';
        text.innerHTML = content;
        div.append(text);

        return div;
      });

      // Restore itinerary - ensure proper typing
      this.itinerary = savedState.itinerary.map(day => ({
        day: day.day || 1,
        title: day.title || 'Untitled Day',
        activities: day.activities?.map(activity => ({
          location: activity.location || '',
          description: activity.description || '',
          time: activity.time
        })) || []
      })) as ItineraryDay[];
      this.inputMessage = savedState.inputMessage;

      // If we have an itinerary, show the view plan button
      if (this.itinerary.length > 0) {
        this.isPlanOpen = false; // Don't open modal on load
      }
    }
  }

  private saveState() {
    // Extract message role and content for storage
    const savedMessages = this.messages.map(msg => {
      const textDiv = msg.querySelector('.text');
      const roleClass = Array.from(msg.classList).find(cls => cls.startsWith('role-'));
      const role = roleClass ? roleClass.replace('role-', '') : 'user';

      return {
        role: role,
        content: textDiv ? textDiv.innerHTML : ''
      };
    });

    const state: SavedState = {
      messages: savedMessages,
      itinerary: this.itinerary,
      inputMessage: this.inputMessage,
      timestamp: Date.now(),
    };

    saveToLocalStorage(state);
  }

  renderMapQuery(params: MapParams) {
    const MAPS_API_KEY = 'AIzaSyC7c1m_Jyz3uw6lbIQUNuH3e6o0NKc_8hk';
    let src = '';
    if (params.location === '') {
      this.previewFrame.src = 'about:blank';
      this.itinerary = [];
      this.isPlanOpen = false;
      return;
    }

    if (params.itinerary) {
      this.itinerary = params.itinerary.map(day => ({
        day: day.day || 1,
        title: day.title || 'Untitled Day',
        activities: day.activities?.map(activity => ({
          location: activity.location || '',
          description: activity.description || '',
          time: activity.time
        })) || []
      })) as ItineraryDay[];
      this.isPlanOpen = true;
    }

    if (params.location) {
      src = `https://www.google.com/maps/embed/v1/place?key=${MAPS_API_KEY}&q=${params.location}`;
    } else if (params.origin && params.destination) {
      src = `https://www.google.com/maps/embed/v1/directions?key=${MAPS_API_KEY}&origin=${params.origin}&destination=${params.destination}`;
    } else if (params.search) {
      src = `https://www.google.com/maps/embed/v1/search?key=${MAPS_API_KEY}&q=${params.search}`;
    }

    if(src) {
      this.previewFrame.src = src;
    }
  }

  setInputField(message: string) {
    this.inputMessage = message.trim();
    this.saveState();
  }

  addMessage(role: string, message: string) {
    const div = document.createElement('div');
    div.classList.add('turn');
    div.classList.add(`role-${role.trim()}`);

    const thinkingDetails = document.createElement('details');
    thinkingDetails.classList.add('hidden');
    const summary = document.createElement('summary');
    summary.textContent = 'Thinking...';
    thinkingDetails.classList.add('thinking');
    thinkingDetails.setAttribute('open', 'true');
    const thinking = document.createElement('div');
    thinkingDetails.append(thinking);
    div.append(thinkingDetails);
    const text = document.createElement('div');
    text.className = 'text';
    text.textContent = message;
    div.append(text);

    // Fix: Use idiomatic Lit property update for arrays to trigger re-render.
    this.messages = [...this.messages, div];

    this.scrollToTheEnd();
    this.saveState();

    return {thinking, text};
  }

  scrollToTheEnd() {
    if (!this.anchor) return;
    this.anchor.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    });
  }

  async sendMessageAction(message?: string, role?: string) {
    if (this.chatState !== ChatState.IDLE) return;

    this.chatState = ChatState.GENERATING;

    let msg = '';
    if (message) {
      msg = message.trim();
    } else {
      // get message and empty the field
      msg = this.inputMessage.trim();
      this.inputMessage = '';
    }

    if (msg.length === 0) {
      this.chatState = ChatState.IDLE;
      return;
    }

    const msgRole = role ? role.toLowerCase() : 'user';

    if (msgRole === 'user' && msg) {
      this.addMessage(msgRole, msg);
    }

    if (this.sendMessageHandler) {
      await this.sendMessageHandler(msg, msgRole);
    }

    this.chatState = ChatState.IDLE;
  }

  private async inputKeyDownAction(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      this.sendMessageAction();
    }
  }

  private focusOnLocation(location: string) {
    if (!location) return;
    this.isPlanOpen = false; // Close the modal to see the map
    this.renderMapQuery({location});
  }

  private resetSession() {
    if (confirm('Are you sure you want to reset the session? This will clear all chat history and map data.')) {
      // Clear localStorage
      clearLocalStorage();

      // Clear current state
      this.messages = [];
      this.itinerary = [];
      this.inputMessage = '';
      this.isPlanOpen = false;
      this.chatState = ChatState.IDLE;

      // Clear map
      this.renderMapQuery({ location: 'World' });

      // Set a default example prompt
      this.setInputField(
        EXAMPLE_PROMPTS[Math.floor(Math.random() * EXAMPLE_PROMPTS.length)],
      );
    }
  }

  private async exportToPDF() {
    const planElement = this.planElement;
    if (!planElement) {
      console.error('Plan element not found');
      return;
    }

    const exportButton = this.exportButton;
    if (exportButton) {
      exportButton.disabled = true;
      exportButton.innerHTML = 'Exporting...';
    }

    try {
      const canvas = await html2canvas(planElement as HTMLElement, {
        scale: 2,
        useCORS: true,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const canvasWidth = canvas.width;
      const canvasHeight = canvas.height;
      const ratio = canvasWidth / canvasHeight;
      const imgHeight = pdfWidth / ratio;
      const pdfHeight = pdf.internal.pageSize.getHeight();
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
      heightLeft -= pdfHeight;

      while (heightLeft > 0) {
        position = -heightLeft;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
        heightLeft -= pdfHeight;
      }
      pdf.save('trip-itinerary.pdf');
    } catch (error) {
      console.error('Failed to export PDF:', error);
    } finally {
      if (exportButton) {
        exportButton.disabled = false;
        exportButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="18px" fill="currentColor"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg> Export PDF`;
      }
    }
  }

  private renderPlanModal() {
    return html`
      <div class="modal-overlay">
        <div class="modal-content">
          <div class="modal-header">
            <h2>Trip Itinerary</h2>
            <div class="modal-header-actions">
              <button class="export-pdf-button" @click=${this.exportToPDF}>
                ${ICON_DOWNLOAD} Export PDF
              </button>
              <button
                class="modal-close-button"
                @click=${() => {
                  this.isPlanOpen = false;
                }}>
                &times;
              </button>
            </div>
          </div>
          <div id="plan">
            ${this.itinerary.length === 0
              ? html`<p>
                  Ask travel chat to create a plan, and your detailed itinerary will
                  appear here.
                </p>`
              : this.itinerary.map(
                  (day) => html`
                    <div class="plan-day">
                      <h3 class="day-title">Day ${day.day}: ${day.title}</h3>
                      <div class="activities-list">
                        ${day.activities.map(
                          (activity) => html`
                            <div
                              class="activity-item"
                              @click=${() =>
                                this.focusOnLocation(activity.location)}>
                              <div class="activity-marker"></div>
                              <div class="activity-content">
                                <div class="activity-header">
                                  <span class="activity-time"
                                    >${activity.time || ''}</span
                                  >
                                  <span class="activity-location"
                                    >${activity.location}</span
                                  >
                                </div>
                                <div class="activity-description">
                                  ${activity.description}
                                </div>
                              </div>
                            </div>
                          `,
                        )}
                      </div>
                    </div>
                  `,
                )}
          </div>
        </div>
      </div>
    `;
  }

  render() {
    return html`<div class="playground">
      <div class="sidebar">
        <div class="sidebar-header">
          <h3>Travel Chat</h3>
          <div class="header-buttons">
            ${this.itinerary.length > 0
              ? html`
                  <button
                    class="view-plan-button"
                    @click=${() => {
                      this.isPlanOpen = true;
                    }}>
                    View Plan
                  </button>
                `
              : ''}
            <button
              class="reset-session-button"
              @click=${() => {
                this.resetSession();
              }}>
              Reset Session
            </button>
          </div>
        </div>
        <div id="chat">
          <div class="chat-messages">
            ${this.messages}
            <div id="anchor"></div>
          </div>

          <div class="footer">
            <div
              id="chatStatus"
              class=${classMap({hidden: this.chatState === ChatState.IDLE})}>
              ${this.chatState === ChatState.GENERATING
                ? html`${ICON_BUSY} Generating...`
                : html``}
              ${this.chatState === ChatState.THINKING
                ? html`${ICON_BUSY} Thinking...`
                : html``}
              ${this.chatState === ChatState.EXECUTING
                ? html`${ICON_BUSY} Executing...`
                : html``}
            </div>
            <div id="inputArea">
              <input
                type="text"
                id="messageInput"
                .value=${this.inputMessage}
                @input=${(e: InputEvent) => {
                  this.inputMessage = (e.target as HTMLInputElement).value;
                }}
                @keydown=${(e: KeyboardEvent) => {
                  this.inputKeyDownAction(e);
                }}
                placeholder="Type your message..."
                autocomplete="off" />
              <button
                id="sendButton"
                class=${classMap({
                  disabled: this.chatState !== ChatState.IDLE,
                })}
                @click=${() => {
                  this.sendMessageAction();
                }}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  height="30px"
                  viewBox="0 -960 960 960"
                  width="30px"
                  fill="currentColor">
                  <path d="M120-160v-240l320-80-320-80v-240l760 320-760 320Z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="main-container">${this.previewFrame}</div>
      ${this.isPlanOpen ? this.renderPlanModal() : ''}
    </div>`;
  }
}
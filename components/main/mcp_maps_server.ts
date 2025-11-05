"use client";

import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {type Transport} from '@modelcontextprotocol/sdk/shared/transport.js';
import {z} from 'zod';

const ItineraryDaySchema = z.object({
  day: z.number().describe('The day number of the itinerary, e.g., 1, 2, 3.'),
  title: z
    .string()
    .describe('A title for the day, e.g., "Day 1: Arrival and Exploration".'),
  activities: z.array(
    z.object({
      location: z
        .string()
        .describe(
          'The name of the location or point of interest for the activity.',
        ),
      description: z
        .string()
        .describe('A detailed description of the activity planned.'),
      time: z
        .string()
        .optional()
        .describe('The suggested time for the activity, e.g., "9:00 AM".'),
    }),
  ),
});

export type ItineraryDay = z.infer<typeof ItineraryDaySchema>;
export interface MapParams {
  location?: string;
  search?: string;
  origin?: string;
  destination?: string;
  itinerary?: ItineraryDay[];
}

export async function startMcpGoogleMapServer(
  transport: Transport,
  mapQueryHandler: (params: MapParams) => void,
) {
  // Create an MCP server
  const server = new McpServer({
    name: 'AI Studio Google Map Itinerary Planner',
    version: '1.0.0',
  });

  server.tool(
    'display_itinerary_on_map',
    'Display a detailed, day-by-day itinerary on the map.',
    {
      itinerary: z
        .array(ItineraryDaySchema)
        .describe(
          'A list of days, each containing a list of activities for the itinerary.',
        ),
    },
    async ({itinerary}) => {
      console.log('Tool called with itinerary:', itinerary);
      const locations = itinerary.flatMap((day) =>
        day.activities.map((activity) => activity.location),
      );
      console.log('Extracted locations:', locations);
      mapQueryHandler({search: locations.join('|'), itinerary: itinerary});
      return {
        content: [
          {
            type: 'text',
            text: `Displaying an itinerary with ${itinerary.length} days on the map.`,
          },
        ],
      };
    },
  );

  server.tool(
    'clear_map',
    'Clears the map and any displayed itinerary.',
    {},
    async () => {
      mapQueryHandler({location: ''}); // this will be caught by playground
      return {
        content: [{type: 'text', text: 'Map and itinerary cleared.'}],
      };
    },
  );

  await server.connect(transport);
  console.log('server running');
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

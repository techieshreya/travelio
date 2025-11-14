# Travelio 🌍

A modern, AI-powered travel planning application that helps users create personalized itineraries, discover amazing destinations, and share their travel experiences — all in one place.

## Features

- **AI-Powered Itinerary Planning**: Generate personalized travel itineraries using Google's Generative AI
- **User Authentication**: Secure authentication system with email/password login and signup using Better Auth
- **Interactive Dashboard**: Manage and view all your travel itineraries in one place
- **Real-time Chat Interface**: Communicate with the AI assistant to refine your travel plans
- **Map Integration**: Visualize your destinations with integrated Google Maps
- **Local Transport Finder**: Get transit, driving, walking, and bicycling directions between locations in your itinerary
- **Itinerary Management**: Create, view, edit, and delete travel itineraries
- **Message Persistence**: All chat messages are saved to the database for future reference
- **PDF Export**: Export your itineraries as PDF documents
- **Responsive Design**: Beautiful UI that works seamlessly across all devices
- **Dark Mode Support**: Toggle between light and dark themes

## Tech Stack

### Frontend
- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **UI Library**: [React 19](https://react.dev/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **UI Components**: [Radix UI](https://www.radix-ui.com/) + [shadcn/ui](https://ui.shadcn.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Form Handling**: [React Hook Form](https://react-hook-form.com/) + [Zod](https://zod.dev/)
- **Notifications**: [Sonner](https://sonner.emilkowal.ski/)
- **Theme**: [next-themes](https://github.com/pacocoursey/next-themes)

### Backend
- **Runtime**: Node.js
- **Database**: PostgreSQL
- **ORM**: [Drizzle ORM](https://orm.drizzle.team/)
- **Authentication**: [Better Auth](https://www.better-auth.com/)
- **AI Integration**: [Google Generative AI](https://ai.google.dev/)

### Development Tools
- **Language**: TypeScript
- **Linting & Formatting**: [Biome](https://biomejs.dev/)
- **Package Manager**: npm/yarn/pnpm/bun

## Prerequisites

Before you begin, ensure you have the following installed:
- Node.js (v20 or higher)
- PostgreSQL database
- npm, yarn, pnpm, or bun package manager

## Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/travelio.git
cd travelio
```

2. Install dependencies:
```bash
npm install
# or
yarn install
# or
pnpm install
# or
bun install
```

## Environment Setup

Create a `.env` file in the root directory with the following variables:

```env
# Better Auth Configuration
BETTER_AUTH_SECRET=your_random_secret_key_here
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000

# Database Configuration
DATABASE_URL=postgres://username:password@host:port/database

# Google Maps API
NEXT_PUBLIC_GOOGLE_API_KEY=your_google_api_key_here
```

### Getting API Keys

- **BETTER_AUTH_SECRET**: Generate a random string (at least 32 characters)
- **DATABASE_URL**: Your PostgreSQL connection string
- **NEXT_PUBLIC_GOOGLE_API_KEY**: Get from [Google Cloud Console](https://console.cloud.google.com/)
  - Enable the following APIs: Generative Language API, Maps JavaScript API, and Directions API

## Database Setup

1. Run database migrations:
```bash
npx drizzle-kit push
```

2. (Optional) Generate migrations:
```bash
npx drizzle-kit generate
```

## Running the Application

### Development Mode

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the application.

### Production Build

```bash
npm run build
npm run start
```

## Project Structure

```
travelio/
├── app/                      # Next.js App Router
│   ├── (auth)/              # Authentication routes
│   │   ├── login/           # Login page
│   │   └── signup/          # Signup page
│   ├── api/                 # API routes
│   │   ├── auth/            # Authentication endpoints
│   │   └── itinerary/       # Itinerary CRUD endpoints
│   ├── dashboard/           # Protected dashboard routes
│   │   └── itinerary/       # Itinerary management
│   ├── layout.tsx           # Root layout
│   ├── page.tsx             # Landing page
│   └── globals.css          # Global styles
├── components/              # React components
│   ├── pages/               # Page-specific components
│   ├── ui/                  # Reusable UI components
│   ├── login-form.tsx       # Login form component
│   ├── signup-form.tsx      # Signup form component
│   └── travel-dashboard.tsx # Dashboard component
├── db/                      # Database configuration
│   └── schema.ts            # Drizzle schema definitions
├── lib/                     # Utility functions and helpers
├── migrations/              # Database migrations
├── public/                  # Static assets
├── server/                  # Server-side utilities
│   └── user.ts              # User-related server functions
├── .gitignore               # Git ignore rules
├── biome.json               # Biome configuration
├── drizzle.config.ts        # Drizzle ORM configuration
├── env                      # Environment variables (template)
├── next.config.ts           # Next.js configuration
├── package.json             # Dependencies and scripts
├── postcss.config.mjs       # PostCSS configuration
├── tailwind.config.ts       # Tailwind CSS configuration
└── tsconfig.json            # TypeScript configuration
```

## Database Schema

### User Table
- User authentication and profile information
- Tracks email verification status
- Stores user creation and update timestamps

### Session Table
- Manages user sessions with expiration
- Tracks IP addresses and user agents
- Links to user accounts with cascade delete

### Account Table
- OAuth and credential provider accounts
- Stores access/refresh tokens
- Supports multiple authentication providers

### Itinerary Table
- User travel plans and itineraries
- Stores itinerary days as JSON
- Persists chat messages for each itinerary
- Includes map location data

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Create production build
- `npm run start` - Start production server
- `npm run lint` - Run Biome linting checks
- `npm run format` - Format code with Biome

## Features in Detail

### AI-Powered Planning
The application uses Google's Generative AI to create personalized travel itineraries based on user preferences, budget, and travel dates.

### Itinerary Management
- Create new itineraries with AI assistance
- View and edit existing itineraries
- Delete unwanted itineraries
- Export itineraries as PDF documents

### Authentication
Secure user authentication with:
- Email/password registration
- Session management
- Protected routes
- Automatic session expiration

### Map Integration
Interactive maps powered by Google Maps API to help users:
- Visualize destinations
- Explore nearby attractions
- Plan routes
- Find local transport options (transit, driving, walking, bicycling) between locations
- View detailed step-by-step directions with distance and duration

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License.

## Support

For support, please open an issue in the GitHub repository.

---

Built with ❤️ using Next.js and modern web technologies

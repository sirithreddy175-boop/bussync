# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
# 🚌 BusSync – College Bus Tracking System

BusSync is a simple, web-based college bus tracking application designed to help students view the live location of college buses without needing to log in.

The project is an experimental initiative to explore real-time GPS tracking, web development, database integration, and location-based services using modern technologies.

## 🚀 Features

### 👨‍✈️ Driver Dashboard
- Driver authentication.
- Start and stop GPS tracking.
- Capture the driver's current location using the browser Geolocation API.
- Automatically send GPS coordinates to the backend.
- Update bus location periodically.
- Manage active tracking sessions.

### 🧑‍🎓 Passenger Dashboard
- View available active buses without logging in.
- Interactive map using OpenStreetMap.
- View bus locations and route information.
- Automatically refresh bus locations.
- View GPS availability and location information.

### 🗺️ Live Location Tracking
- Browser-based GPS tracking.
- Automatic GPS coordinate updates.
- Supabase Edge Functions for receiving location updates.
- Public RPC for securely retrieving approximate bus locations.
- Leaflet-powered interactive map.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend development |
| Vite | Development server and build tool |
| JavaScript | Application logic |
| Supabase | Backend and database |
| PostgreSQL | Database management |
| Supabase Auth | Driver authentication |
| Supabase Edge Functions | GPS location updates |
| Supabase RPC | Public bus location access |
| Leaflet | Interactive maps |
| OpenStreetMap | Map data |
| Lucide React | Icons |
| CSS | Styling and responsive design |

## 🏗️ Application Architecture

The application follows this basic architecture:

```text
          DRIVER
             |
             v
     Browser Geolocation
             |
             v
       React Dashboard
             |
             v
    Supabase Edge Function
             |
             v
      PostgreSQL Database
       (bus_locations)
             |
             v
      Public RPC Function
             |
             v
     Passenger Dashboard
             |
             v
       Leaflet Map
             |
             v
      OpenStreetMap
```

## ⚙️ Installation and Setup

### Prerequisites

Install the following:

- Node.js
- npm
- Git
- A Supabase account

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
```

Navigate into the project directory:

```bash
cd bus-gps
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root.

Add your Supabase project credentials:

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Never commit your `.env` file or expose your Supabase service-role key.

### 4. Start the Development Server

```bash
npm run dev
```

Open the local development URL provided by Vite.

### 5. Build for Production

```bash
npm run build
```

### 6. Run Lint

```bash
npm run lint
```

## 🗄️ Database Overview

BusSync uses Supabase PostgreSQL.

Important database tables:

| Table | Purpose |
|---|---|
| `buses` | Stores bus information |
| `trips` | Manages active and completed trips |
| `bus_locations` | Stores the latest GPS coordinates |

### Database Security

- Row Level Security (RLS) is enabled.
- Drivers use authenticated access for GPS operations.
- Anonymous passengers can read permitted active bus and trip information.
- Anonymous users cannot directly read the raw `bus_locations` table.
- A restricted PostgreSQL RPC function provides rounded public GPS coordinates.

Public location access is provided through:

```text
get_public_bus_locations()
```

## 📍 GPS Tracking Workflow

1. The driver logs into the application.
2. The driver starts a tracking session.
3. The browser requests location permission.
4. The Geolocation API retrieves the current coordinates.
5. Coordinates are sent to the Supabase Edge Function.
6. The Edge Function updates the corresponding bus location.
7. The passenger dashboard periodically requests public bus locations.
8. The map updates the bus marker when new coordinates arrive.

## 🔐 Security Considerations

- Never expose service-role credentials in frontend code.
- Use environment variables for frontend Supabase configuration.
- Keep RLS enabled.
- Restrict database write operations.
- Do not expose raw driver GPS coordinates to anonymous users.
- Public tracking uses approximate coordinates.

## 📱 Mobile Compatibility

BusSync is designed as a responsive web application.

It can be accessed through mobile browsers.

Driver GPS tracking requires:
- Location permission.
- A supported browser.
- A secure context (HTTPS, or localhost during development).

## 🧪 Project Status

**Status: Experimental / Under Development**

BusSync is currently being developed and tested as a college-level practical project.

Some features may require further testing and improvements.

## 🎯 Project Objective

The objective of BusSync is to experiment with building a practical real-time transportation tracking system using accessible web technologies.

The project focuses on learning:

- Frontend development.
- Backend integration.
- Database management.
- Authentication and authorization.
- GPS and location services.
- API integration.
- Real-time application development.
- Application security.

## 👨‍💻 Developer

**Maddi Sirith Reddy**

B.Tech – Computer Science and Engineering (AI & ML)

Interested in Artificial Intelligence, Machine Learning, Web Development, and building practical technology solutions.

---

*Built as a learning experiment for college transportation tracking.*
# Market Watch Frontend

React + TypeScript + Vite + Tailwind CSS frontend for the Market Watch dashboard.

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

## Available Scripts

- `npm run dev` - Start development server (port 5173)
- `npm run build` - Type-check and build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## API Integration

The frontend connects to the FastAPI backend via Vite proxy (`/api` → `http://localhost:8000`). See [root README](../README.md#api-endpoint-overview) for complete API documentation.

## Project Structure

```
frontend/
├── src/
│   ├── components/     # Reusable UI components
│   │   ├── charts/     # Chart components (Recharts)
│   │   └── ui/         # Base UI components
│   ├── lib/            # API client & types
│   ├── pages/          # Page components (Dashboard, Businesses, Competitors, Changes)
│   ├── App.tsx         # Router with Layout/Sidebar
│   └── main.tsx        # Entry point
├── vite.config.ts      # Vite config with API proxy
├── tailwind.config.js  # Tailwind configuration
└── package.json
```

## Design System

- **Colors**: Slate (neutral), Purple (accent), Blue/Green/Red (semantic)
- **Typography**: System fonts, consistent sizing
- **Spacing**: 4px base unit
- **Border Radius**: 0.5rem (8px) default
- **Shadows**: Subtle, layered

See [root README](../README.md) for complete project documentation.

# Architecture

## Overview

The project uses Next.js for both the frontend and backend,
with Supabase handling the database, authentication,
file storage and real-time updates.

I chose this approach to keep the project manageable
without maintaining a separate backend server.

## Tech Stack

| Component | Technology |
|    ---    |     ---    |
| Frontend  | Next.js, React, TypeScript |
| Backend   | Next.js Route Handlers |
| Database  | PostgreSQL |
| Backend Services | Supabase |
| Styling   | Tailwind CSS, shadcn/ui |
| Animations| Motion |
| PWA       | Serwist |
| Notifications | Web Push API |
| Hosting   | Cloudflare Workers, OpenNext |
| Testing   | Vitest, Playwright, k6 |
| CI/CD     | GitHub Actions |

## System Architecture

```mermaid
flowchart TD
    A[Customer] --> C[Next.js Application]
    B[Admin] --> C
    C --> D[API Route Handlers]
    D --> E[(PostgreSQL)]
    D --> F[Supabase Auth]
    D --> G[Supabase Storage]
    E --> H[Supabase Realtime]
    H --> A
    H --> B
    D --> I[Web Push]
    I --> A
    I --> B
```

## Planned Database Tables

- profiles
- products
- categories
- orders
- order_items
- payments
- operating_hours
- store_settings
- push_subscriptions
- order_status_history

The database structure may change during implementation.

## Security

- Role-based access control.
- Row Level Security.
- Server-side input validation.
- Private receipt storage.
- Protected admin routes.
- Duplicate order prevention.
- Environment variables for secrets.

## Deployment

The application will be deployed using Cloudflare Workers
and OpenNext, subject to free-tier limits and compatibility.

Docker and Nginx will be used separately to demonstrate
load balancing in a local environment.

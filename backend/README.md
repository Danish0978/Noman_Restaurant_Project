# Noman Restaurant Project Backend

TypeScript and Express API for restaurant operations. The `src` directory contains the API, MongoDB models, seed data, and server startup code. API routes and request examples are documented in `API_DOCUMENTATION.md`.

## Setup

1. Install Node.js and start a MongoDB instance.
2. Copy `.env.example` to `.env` and set a private `JWT_SECRET` and the desired `MONGODB_URI`.
3. From this directory, run `npm install`.
4. Start the API with `npm run dev` (default port `5000`).

Use `npm run build` to compile the server, `npm start` to run the compiled build, and `npm run seed` to import the starter JSON records into an empty database.

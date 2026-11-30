# Hotel Voice Price Calculator — Hackathon MVP

A voice-first hotel inquiry and price estimate prototype for reception. Supports manual entry and browser speech recognition (where supported) with language options for Indian English, Hindi, and Marathi. It includes couple hourly/overnight, family, and business demo rate rules, plus a reception approval step.

## Run with Docker

```bash
docker compose up --build
```

Open **http://localhost:3000**. The health endpoint is **http://localhost:3000/api/health**.

## No keys needed

No external API or secret key is needed. The browser speech feature uses the browser's speech-recognition implementation and may depend on browser permissions, browser support, and network behavior. Manual transcript and form entry remain available.

## Demo pricing (not real hotel rates)

- Couple: hourly slabs (1h ₹900, 2h ₹1,500, 3h ₹2,100, 4+ hours ₹2,600) or overnight ₹2,600.
- Family: ₹3,200/night, 3 guests included, extra guest ₹700/night.
- Business: ₹2,800/night, 1 guest included, extra guest ₹600/night.

**Replace sample rates in `server.js` with hotel-owner-approved rates before any real customer use.** Availability, taxes, deposits, cancellation rules, early/late check-in, and rounding policies are not yet modeled.

## Workflow

1. Reception selects the language and starts speech capture, or manually enters the request.
2. Guest name/category/guest count are partially extracted from transcript when simple phrases are recognized; verify every field.
3. Reception sets dates and times and calculates the estimate.
4. The quote breakdown is displayed and reception can approve it or mark it for correction.

## Repository structure

```text
.
├── Dockerfile
├── docker-compose.yml
├── server.js
├── .env.example
├── .gitignore
├── README.md
└── public
    ├── index.html
    ├── styles.css
    └── app.js
```

## API

- `GET /api/health` — health status.
- `POST /api/quote` — JSON request containing `category`, `guests`, `checkIn`, `checkOut`, `checkInTime`, `checkOutTime`, and for couple hourly mode `mode: "hourly"`. Returns estimate, base amount, surcharge, nights, duration, and demo rates used.

## Important scope / safety

This is a hackathon prototype, not a production booking system. Quotes are estimates and require reception review. No customer data is persisted. There is no hotel availability integration, telephony integration, true speech-to-text server, account system, authentication, payment, or tax calculation. Do not expose this prototype as a production service with real customer data.

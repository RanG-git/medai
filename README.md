# MedAI – AI Healthcare Platform

React (Vite) app, responsive for phone and laptop, ready for Netlify.

## Run locally
```
npm install
npm run dev        # http://localhost:5173
```
Demo logins: `patient@medai.com / patient123`, `doctor@medai.com / doctor123` (or use "Try the demo" on the home page).

## Deploy to Netlify
1. Push this folder to GitHub, then Netlify -> Add new site -> Import from Git. Settings are read from `netlify.toml` (build `npm run build`, publish `dist`).
   Or drag-and-drop: run `npm run build` and drop the `dist` folder (the serverless AI proxy needs the Git or CLI deploy).
2. Built-in AI for your clients (no key needed on their side): Site configuration -> Environment variables -> add `GEMINI_API_KEY`
   (or `ANTHROPIC_API_KEY`). Optional: `AI_MODEL`, `RATE_LIMIT` (default 20 requests / 10 min / visitor), `ALLOWED_ORIGINS`.
   Redeploy. The deployed site uses this proxy by default. Set a spending cap in your Google/Anthropic console too.

## Features
- Login/signup (patient or doctor), "keep me signed in" option, data saved in the browser right after registration.
- AI chatbot: offline engine by default; in Settings use your own Claude / OpenAI / Gemini key, or the Netlify proxy. Voice input where the browser supports it.
- Doctor recommendation engine: ranks by specialty match (50%), rating, availability, experience, fee. Used by the chatbot and the Doctors page.
- Records: upload prescriptions/reports/lab files (IndexedDB, max 5 MB). Doctors can write prescriptions for their own patients; active medicines show as reminders.
- Live monitor: demo stream, Bluetooth heart-rate band (Chrome/Edge), or your own API URL + key (polled, JSON with heartRate/spo2/temperature). Real-time air quality via Open-Meteo (no key).
- Dark/light theme, mobile tab bar + laptop sidebar, installable as a PWA.

## Important notes
- Backend is simulated in `src/api/mockApi.js` (localStorage), so accounts exist per browser only. For real multi-user use, build an Express + MongoDB server with the same routes and replace `request()`.
- An API key typed into Settings is stored in that browser. For a public site prefer the Netlify proxy, and add rate limiting before sharing the URL widely.
- Custom live-data APIs must allow browser requests (CORS).
- Not medical advice. Symptom guidance is informational.

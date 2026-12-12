# DELSA — AI Holographic Assistant

A React + Three.js exhibition app with a procedural animated 3D hijabi avatar, Gemini-powered chat, speech input/output, optional “Hey Delsa” wake phrase, transcript export, and a four-view hologram display mode.

## What is included

- Animated Three.js half-body avatar with idle movement, glow and speaking/listening/thinking states.
- Responsive tablet-friendly interface and four-view pyramid layout toggle.
- Gemini API called securely from `/api/chat` (the key is never placed in frontend code).
- Browser speech recognition, text-to-speech, manual microphone control and optional wake phrase.
- Medium-length English answers (system prompt targets 2–4 sentences / under 90 words; output token cap is configurable).
- Optional session transcript capture and CSV export.
- Reset conversation and selectable device voices.

## Deploy to Vercel

1. Create a GitHub repository and upload this project.
2. Import the repository at https://vercel.com/new.
3. In Vercel → Project → Settings → Environment Variables, add:
   - `GEMINI_API_KEY` = your Google AI Studio API key
   - `GEMINI_MODEL` = `gemini-2.5-flash` (change if your Google account uses a different available model)
   - `MAX_OUTPUT_TOKENS` = `220`
4. Redeploy after adding environment variables.
5. Open the deployed HTTPS URL on the tablet. Allow microphone permission.

**Never put your Gemini API key in `src/`, `index.html`, or a public GitHub file.** Do not share the key in chat.

## Run locally

Requirements: Node.js 20+.

```bash
npm install
npm run dev
```

The Vite development server does not run Vercel serverless functions. To test the Gemini endpoint locally, install Vercel CLI and use:

```bash
npm install -g vercel
vercel dev
```

Create a local `.env` file (never commit it) with `GEMINI_API_KEY`, `GEMINI_MODEL`, and `MAX_OUTPUT_TOKENS`.

## Using the hologram pyramid

1. Open DELSA on the tablet and tap the hologram layout switch.
2. Set the tablet to landscape and full screen.
3. For a clean full-screen hologram output, open the deployed URL with `?display=holo` (for example `https://your-project.vercel.app/?display=holo`). This hides the dashboard and shows four rotated avatar views with small voice controls.
4. The normal dashboard remains available at the base URL for settings, text chat and transcript export.
5. Calibrate the size, orientation and spacing against your actual acrylic pyramid before the exhibition. Different pyramid dimensions and tablet aspect ratios need different CSS tuning.
6. Increase tablet brightness and shield the display/pyramid from direct room light. A black enclosure improves contrast.

The four-view arrangement is a starting layout, not a calibrated optical measurement for your exact pyramid.

## Voice and wake phrase limitations

- Use a Chromium-based browser (Chrome is a good first test) and allow microphone permission.
- Browser speech recognition availability and continuous listening behavior vary by device, browser and network. Android/tablet browsers may stop recognition or not support it.
- “Hey Delsa” is implemented using browser speech recognition, not a dedicated always-on wake-word chip. It must remain open with microphone permission, and may need to be restarted. Test on the actual tablet before relying on it.
- Always keep the manual **Talk to DELSA** button and text input as fallbacks.
- Browser text-to-speech uses voices installed on the device. Voice quality and available voices vary.
- Place the Bluetooth speaker away from the tablet microphone to reduce feedback. Speech recognition pauses when the app is speaking only through normal browser behavior; if you use wake mode in a noisy hall, test carefully.

## Important scope notes

This is a complete deployable project source, but no web app can be guaranteed on your exact tablet or optical pyramid without testing there. The included avatar is a procedural stylized 3D character, not a scanned human or a separately rigged GLB character. The four-view layout needs physical calibration. The wake phrase depends on browser speech recognition and is not guaranteed to be always-on. API usage is subject to the model and account quotas set by Google.

## Exhibition checklist

- [ ] Add Gemini API key in Vercel Environment Variables and redeploy.
- [ ] Confirm the chosen Gemini model is enabled for your API key.
- [ ] Test chat on the deployed HTTPS URL.
- [ ] Allow microphone permission and test voice input.
- [ ] Test the wake phrase repeatedly on the actual tablet.
- [ ] Test speaker volume and microphone feedback in the exhibition room.
- [ ] Calibrate four-view size/orientation with the acrylic pyramid.
- [ ] Keep the manual mic and typed input available as backup.

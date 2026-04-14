# L'Oréal Product-Aware Routine Builder

This project is a GitHub-ready version of the routine builder chatbot assignment.

## Files included
- `index.html`
- `style.css`
- `script.js`
- `products.json`
- `worker.js`

## Before you publish
1. Upload all files into your GitHub repo.
2. Open `script.js`.
3. Replace `PASTE_YOUR_CLOUDFLARE_WORKER_URL_HERE` with your deployed Worker URL.
4. If you use the included `worker.js`, add your OpenAI API key as a Cloudflare Worker secret named `OPENAI_API_KEY`.
5. Commit and push.
6. Turn on GitHub Pages in your repo settings.

## What this version includes
- Category filter
- Product search
- Product selection and unselection
- Selected products list
- Remove individual items
- Clear all selections
- LocalStorage saving
- Product descriptions
- Generate routine button
- Follow-up chat
- RTL toggle
- Responsive layout

## Notes
- If you do not add your Worker URL yet, the chatbot still shows a demo fallback response so the page does not break.
- The included `products.json` is a sample product dataset so you can upload and test the assignment structure right away.

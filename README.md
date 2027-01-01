# AI Image Gallery

A private, searchable image library. Upload pictures and an AI model describes each one, tags it and pulls out its dominant colours, so you can find anything later by what is *in* it, not by its file name.

**Live demo:** [ai-image-gallery-ganq.onrender.com](https://ai-image-gallery-ganq.onrender.com) &nbsp;·&nbsp; **API:** [upaks-ai-image-gallery-api.hf.space](https://upaks-ai-image-gallery-api.hf.space/api/health)

> **Heads-up:** the AI runs on a free CPU server. The first upload after a quiet period can take a minute while it wakes up, and each picture takes a few seconds to analyse.

## Screenshots

*Screenshots use generated sample artwork and demo data, not real user pictures.*

| Landing page | Gallery (dark) |
|---|---|
| ![Landing page](docs/screenshots/landing-dark.png) | ![Gallery in dark mode](docs/screenshots/gallery-dark.png) |

| Image viewer | Gallery (light) |
|---|---|
| ![Image viewer with AI description, tags and colours](docs/screenshots/viewer-dark.png) | ![Gallery in light mode](docs/screenshots/gallery-light.png) |

| Sign in | Landing page (light) |
|---|---|
| ![Sign in page](docs/screenshots/signin.png) | ![Landing page in light mode](docs/screenshots/landing-light.png) |

<!-- Optional: add a demo login here for reviewers who do not want to sign up (use a throw-away account with sample pictures only). -->

---

## What it does

- **Upload** JPEG and PNG images by drag and drop, in batches, with a status for every file.
- **AI analysis** writes a description, tags and the top colours for each image, in the background.
- **Search** by words in the tags or description, or click a colour to filter by it.
- **Find similar** images, based on shared tags and colours.
- **Viewer** with keyboard navigation, tag editing, download, retry and delete.
- **Accounts** with email and password, and password reset by email. Every user sees only their own images.
- **Export** the current results as JSON.
- **Light and dark themes**, responsive layout.

## How it works

```
 Browser (React)
   |  1. sign in                         -> Supabase Auth
   |  2. upload image + thumbnail        -> Supabase Storage (private bucket)
   |  3. save image row                  -> Supabase Postgres (row level security)
   |  4. "please analyse image 42" + token
   v
 FastAPI backend (Hugging Face Space)
   - checks the token and that the image belongs to that user
   - downloads the image through a short-lived signed link
   - BLIP model writes a caption  ->  tags + colours are derived
   - saves the result (or "failed") to Postgres
   ^
   |  5. the browser polls and shows the result as soon as it is ready
```

## Engineering highlights

**Privacy and security**
- **Row Level Security** on every table: a user can only read and change their own rows.
- **Private storage.** Images live in a private bucket and are shown through signed links that expire after an hour.
- **The backend does not trust the browser.** It verifies the user's Supabase access token, confirms the image is theirs, and only accepts image links from this project's storage. An `AUTH_ENFORCE` switch allows a safe, gradual rollout.
- **Secrets stay server-side.** The Supabase service-role key exists only on the backend and is git-ignored.

**Honest AI status**
- An image is *Awaiting analysis*, *Analysing*, *Analysis failed* or done, and the interface never blurs them.
- When the model fails, the backend records **failed**. It never saves placeholder tags or colours as if the analysis had worked, and a **Retry analysis** button is offered.
- A mistyped `AI_SERVICE` setting stops the server at startup instead of silently switching to fake captions.

**Product and UX**
- Designed landing page, sign-in and gallery sharing one visual system, with light and dark themes built on CSS variables.
- Search runs in the database through a small SQL function, with an automatic fallback if it is not installed.
- Deleting an image removes its analysis, its row and both files, after a confirmation.

**Quality**
- 112 frontend tests (Vitest and Testing Library) and 41 backend tests (pytest) covering search, filters, status handling, uploads, delete, retry, authorisation and failure handling.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router |
| Backend | Python, FastAPI, Uvicorn |
| AI | BLIP (`Salesforce/blip-image-captioning-base`) via Hugging Face Transformers, CPU inference |
| Data, auth, files | Supabase: PostgreSQL, Auth, Storage |
| Hosting | Render (frontend), Hugging Face Spaces (backend) |
| Tooling | Docker and Docker Compose, Vitest, pytest |

## Project layout

```
src/
  pages/          Landing, Gallery, sign in / up, password reset
  components/     ImageGrid, ImageModal (viewer), ImageUpload, workspace/*
  lib/            supabase client, API client, signed-URL storage, search, image actions
  tests/          frontend tests
backend/
  main.py         FastAPI app: auth checks, AI pipeline, search, similar images
  tests/          backend tests
```

## Run it locally

You need Node 18+, Python 3.11+ and a free [Supabase](https://supabase.com) project.

**1. Install and configure**

```bash
git clone https://github.com/Upaks/AI-Image-Gallery.git
cd AI-Image-Gallery
npm install
```

Create `.env` in the project root:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
# Leave empty locally (Vite proxies /api to the backend). Set to the backend URL when deployed.
VITE_API_BASE_URL=
```

Create `backend/.env` (never commit it):

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
AI_SERVICE=huggingface        # huggingface | openai | google | mock (mock = fake captions, development only)
FRONTEND_URL=http://localhost:3000
AUTH_ENFORCE=true             # require a valid login token on the API
```

**2. Set up Supabase**

- Tables: `images` (`id`, `user_id`, `filename`, `original_path`, `thumbnail_path`, `uploaded_at`) and `image_metadata` (`image_id`, `user_id`, `description`, `tags` text[], `colors` text[], `ai_processing_status`, `created_at`, `updated_at`).
- Turn on Row Level Security for both tables, with policies so that users can read, insert, update and delete only rows where `auth.uid() = user_id`.
- Create a **private** storage bucket named `images`, with policies limiting each user to files under their own `<user-id>/` folder.
- Optional, for faster search: create a `search_image_ids(search_text text)` SQL function. The app falls back to searching in the browser if it is missing.

**3. Start both servers**

```bash
# terminal 1: backend (the first start downloads the AI model, about 1 GB)
cd backend
python -m venv venv && venv\Scripts\activate      # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
pip install torch --index-url https://download.pytorch.org/whl/cpu
uvicorn main:app --reload --port 8000

# terminal 2: frontend
npm run dev                                        # http://localhost:3000
```

**Or with Docker:** `docker compose up -d --build` serves everything at http://localhost:8080 (it uses the same two `.env` files).

## Tests

```bash
npm test                      # frontend
cd backend && python -m pytest tests -q   # backend (needs fastapi, supabase, httpx, pillow, pytest)
```

## Deployment

| Part | Where | Notes |
|---|---|---|
| Frontend | Render, Static Site | Build `npm install && npm run build`, publish `dist`, add a rewrite `/*` to `/index.html`. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL` (the backend URL). |
| Backend | Hugging Face Space (Docker) | Variables: `SUPABASE_URL`, `FRONTEND_URL`, `AUTH_ENFORCE`. Secret: `SUPABASE_SERVICE_ROLE_KEY`. |
| Data | Supabase | Add the site's `/reset-password` address under Authentication, URL Configuration. |

A free uptime monitor pinging `/api/health` every few minutes keeps the free backend from sleeping. The model is loaded when the server starts, so uploads do not wait for it.

## Known limitations and next steps

- **Tags come from one short caption**, so they are basic and "find similar" works best for obvious matches. Next: a stronger captioning model such as Florence-2, or image embeddings for true visual similarity.
- **Free-tier hosting** means slow first requests and slow analysis.
- **Thumbnails are small (300 px)**; sharper, correctly proportioned thumbnails are planned.
- **Search scans a user's rows without an index**, which is fine for thousands of images. A trigram index would scale it further.
- **Possible additions:** albums, bulk actions, image sharing, automatic retry of failed analyses.

## Licence

Built as a portfolio project. Feel free to explore, use and adapt it.

## Acknowledgements

[Hugging Face](https://huggingface.co/) (Transformers, BLIP) · [Supabase](https://supabase.com/) · [FastAPI](https://fastapi.tiangolo.com/) · [React](https://react.dev/) · [Tailwind CSS](https://tailwindcss.com/)

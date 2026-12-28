# AI Image Gallery

An AI-powered image management application that allows users to upload, organize, and search their image collections using automatically generated descriptions, tags, and dominant colors.

Built with React, FastAPI, Supabase, and Hugging Face Transformers. The application uses Docker Compose to orchestrate its frontend, backend, and Nginx reverse proxy.

**Live Demo:** [Frontend](https://ai-image-gallery-sable.vercel.app) · [Backend API](https://upaks-ai-image-gallery-api.hf.space)


---

## Features

### Image Management
- Upload single or multiple images using drag and drop.
- Support for JPEG and PNG formats.
- Client-side thumbnail generation.
- Store original images and thumbnails in Supabase Storage.
- Upload progress indicators and paginated gallery.
- Download original images.

### AI-Powered Analysis
- Automatically generate image descriptions and relevant tags.
- Extract dominant colors with hexadecimal values.
- Process images asynchronously without blocking uploads.
- Display processing status and handle AI failures gracefully.

### Intelligent Search
- Search images using descriptions and tags.
- Find similar images using tag and color similarity.
- Filter images by dominant colors.
- Export search results and metadata as JSON.

### Authentication and User Experience
- Supabase email/password authentication.
- User-specific data access enforced through Row Level Security (RLS).
- Protected gallery routes.
- Responsive interface with dark mode.
- Inline tag editing and persistent user preferences.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Python, FastAPI, Uvicorn |
| AI | Hugging Face Transformers, BLIP |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Object Storage | Supabase Storage |
| Containerization | Docker, Docker Compose |
| Reverse Proxy | Nginx |
| Testing | Vitest |

### AI Model

The application uses the `Salesforce/blip-image-captioning-base` model through Hugging Face Transformers.

The model runs locally within the backend container using CPU inference. It generates image captions that support the application's metadata and search functionality, while Pillow handles image processing and dominant color extraction.

---

## Architecture

The application consists of three Docker services connected through a shared Docker network.

```text
                 Browser
                    |
                    v
              Nginx Reverse Proxy
                 Port 8080
                    |
           +--------+--------+
           |                 |
           v                 v
       Frontend            Backend
       React/Vite          FastAPI
         :80                :7860
                             |
                    +--------+--------+
                    |                 |
                    v                 v
                 Supabase          BLIP Model
              Auth / Database     CPU Inference
                 / Storage
```

### Service Responsibilities

- **Frontend:** Serves the React application and communicates with the backend API.
- **Backend:** Handles API requests, image analysis, and Supabase integration.
- **Nginx:** Acts as a reverse proxy, routing frontend requests and API traffic to the appropriate services.
- **Supabase:** Provides authentication, PostgreSQL database functionality, and image storage.
- **Hugging Face:** Supplies the pretrained BLIP model used for local image analysis.

### Docker Persistence

The Hugging Face model cache is stored in a named Docker volume:

`huggingface`

This allows downloaded model files to persist across container recreation, avoiding unnecessary downloads on subsequent deployments.

---

## Getting Started

### Prerequisites

- Docker Desktop or Docker Engine with Docker Compose.
- A Supabase account and project.
- Git.

The backend performs CPU-based model inference. Sufficient available RAM and CPU resources are recommended.

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/AI-Image-Gallery.git
cd AI-Image-Gallery
```

### 2. Configure Environment Variables

Create the required environment files.

**Frontend environment variables**

Configure the following variables in the root `.env` file:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

These values are supplied to the frontend during its Docker image build.

**Backend environment variables**

Create `backend/.env`:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
AI_SERVICE=huggingface
FRONTEND_URL=http://localhost:8080
PORT=7860
```

Keep all secret credentials out of version control.

### 3. Configure Supabase

Before starting the application:

1. Create a Supabase project.
2. Execute the SQL schema in `database/schema.sql`.
3. Create an `images` storage bucket.
4. Configure the storage access policies using `database/storage-policies.sql`.
5. Ensure database and storage policies enforce user-specific access through `auth.uid()`.

### 4. Start the Application

Build and start the services:

```bash
docker compose up -d --build
```

The application will be available at:

**Frontend:** http://localhost:8080

**Backend API:** http://localhost:8080/api/

**Health Check:** http://localhost:8080/api/health

The backend downloads the BLIP model on its first initialization if it is not already present in the persistent cache. Initial startup and model loading can take several minutes depending on network speed and available hardware.

### 5. Monitor the Containers

Check service status:

```bash
docker compose ps
```

Follow backend logs:

```bash
docker compose logs -f backend
```

Monitor resource consumption:

```bash
docker stats
```

Stop the services:

```bash
docker compose down
```

The named Hugging Face volume is preserved when using `docker compose down`. Avoid `docker compose down -v` unless you intentionally want to remove persistent volumes.

---

## Docker Configuration

The project uses separate Dockerfiles for the frontend and backend, with Docker Compose coordinating the services.

| Component | Configuration |
|---|---|
| Frontend | `Dockerfile.frontend` |
| Backend | `backend/Dockerfile.backend` |
| Orchestration | `docker-compose.yaml` |
| Reverse Proxy | `nginx.conf` |
| Persistent Model Cache | `huggingface` named volume |

### Networking

The services communicate through a shared Docker bridge network.

Nginx is the only service exposing a host port. It forwards requests internally to the frontend and backend containers.

This keeps the application services accessible through a single entry point rather than exposing each container independently.

---

## Testing

The frontend uses Vitest for unit testing.

Run the test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm test -- --watch
```

The existing test suite contains 37 tests covering:

- Image validation and processing utilities.
- Search and filtering functionality.

---

## Security

Security considerations implemented in the application include:

- Supabase authentication and protected frontend routes.
- Row Level Security for user-specific database access.
- Backend-only handling of the Supabase service role key.
- Environment-based configuration for sensitive credentials.
- Server-side request validation through Pydantic.
- Restricted cross-origin access through CORS configuration.

**Important:** Never commit `.env` files or expose the Supabase service role key in frontend code.

---

## Deployment

The application has also been deployed using separate hosting services:

| Component | Platform |
|---|---|
| Frontend | [Vercel](https://vercel.com/) |
| Backend | [Hugging Face Spaces](https://huggingface.co/spaces) |
| Database and Storage | [Supabase](https://supabase.com/) |

The Docker Compose configuration provides a reproducible local environment, while the deployed services allow the application to be accessed publicly.

---

## Future Improvements

Potential enhancements include:

- Image deletion and bulk management.
- Albums, folders, and collections.
- Advanced image filtering.
- Failed AI processing retries.
- Improved visual similarity using image embeddings.
- Image sharing between users.
- Additional image metadata editing capabilities.

---

## License

This project was developed as part of a developer challenge. Feel free to explore, use, and modify it.

---

## Acknowledgments

- [Hugging Face](https://huggingface.co/) – Transformers library and BLIP model.
- [Supabase](https://supabase.com/) – Authentication, database, and storage.
- [FastAPI](https://fastapi.tiangolo.com/) – Backend API framework.
- [React](https://react.dev/) – Frontend UI library.
- [Docker](https://www.docker.com/) – Containerization and orchestration.
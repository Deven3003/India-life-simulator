# GitHub upload from iPhone (no Codespaces)

This ZIP keeps the app files in their correct folder structure. GitHub's iPhone upload picker may not upload folders recursively, so extract this ZIP in the iPhone Files app and upload the files folder by folder into the matching GitHub folders.

## Upload order
1. Upload root files: README.md, render.yaml, docker-compose.yml, .gitignore, .env.example.
2. Create `backend/app/` in GitHub using Add file → Create new file and filename `backend/app/__init__.py`. Then upload the other files from the extracted `backend/app` folder into that GitHub folder.
3. Upload `backend/Dockerfile`, `backend/requirements.txt`, and `backend/.dockerignore` into `backend/`.
4. Create `frontend/src/` in GitHub using Add file → Create new file and filename `frontend/src/main.jsx`. Then upload the other files from the extracted `frontend/src` folder into that GitHub folder.
5. Upload the remaining files from the extracted `frontend/` folder into GitHub's `frontend/` folder.
6. Commit each upload.

Do not upload the ZIP itself as the final application source. Do not upload `.env` files containing secrets.

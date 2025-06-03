FROM node:20 AS base

# Frontend build
FROM base AS frontend
WORKDIR /app/frontend
COPY ./frontend/package.json ./
RUN npm install
COPY ./frontend/ ./
ENV HOST=0.0.0.0
ENV PORT=5173
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# Backend build
FROM base AS backend
WORKDIR /app/backend
COPY ./backend/package.json ./
RUN npm install
COPY ./backend/ ./
EXPOSE 3000
CMD ["npm", "start"]

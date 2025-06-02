FROM node:20 AS base

# Frontend build
FROM base AS frontend
WORKDIR /app/frontend
COPY ./frontend/package.json ./
RUN npm install
COPY ./frontend/ ./
EXPOSE 3001
CMD ["npm", "start"]

# Backend build
FROM base AS backend
WORKDIR /app/backend
COPY ./backend/package.json ./
RUN npm install
COPY ./backend/ ./
EXPOSE 3000
CMD ["npm", "start"]

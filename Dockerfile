FROM node:20 AS base

WORKDIR /app

FROM base AS backend
COPY ./backend/package.json ./
RUN npm install
COPY ./backend/ ./
EXPOSE 3000
CMD ["npm", "start"]

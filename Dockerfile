FROM node:24-slim AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-slim
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /workspace/dist/appMercado ./
USER node
ENV PORT=4000
EXPOSE 4000
CMD ["node", "server/server.mjs"]

FROM node:24-slim AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-slim
# Al ejecutar solo se usa node: npm trae dependencias propias con fallos y se quita.
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* \
    /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
WORKDIR /app
COPY --from=build /workspace/dist/appMercado ./
USER node
ENV PORT=4000
EXPOSE 4000
CMD ["node", "server/server.mjs"]

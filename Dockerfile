FROM node:20-alpine
WORKDIR /app
COPY package.json server.js ./
COPY lib ./lib
COPY public ./public
ENV PORT=7860
ENV DATA_DIR=/app/data
EXPOSE 7860
CMD ["node", "server.js"]

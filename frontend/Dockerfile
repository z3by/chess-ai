# Stage 1: Build the Vite application
FROM node:20-alpine AS build

WORKDIR /app

# Copy dependency files
COPY package*.json ./

# Install dependencies clean-room style
RUN npm ci

# Copy source files
COPY . .

# Build application
RUN npm run build

# Stage 2: Serve the application with Nginx
FROM nginx:alpine

# Copy build output to Nginx's HTML serving directory
COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

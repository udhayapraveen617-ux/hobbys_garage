FROM node:20-bullseye

# Working directory
WORKDIR /usr/src/app

# Install deps
COPY package*.json ./
RUN npm install

# Copy source
COPY . .


# Start backend
CMD ["npm", "start"]
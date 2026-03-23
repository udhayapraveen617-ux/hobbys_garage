import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import route from './route/route.js';

dns.setServers(['1.1.1.1', '8.8.8.8']);

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors({
  origin: '*',
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Origin', 'Accept', 'X-Requested-With'],
}));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, 'uploads');
const avatarDir = path.join(uploadsDir, 'avatars');
fs.mkdirSync(avatarDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'HobbyGarageElite backend is running',
  });
});

app.get('/signup', (_req, res) => {
  return res.redirect(302, '/api/users/signup');
});

app.use('/api', route);

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('Connected to the database');

    app.listen(process.env.PORT, () => {
      console.log(`Server is running on ${process.env.PORT}`);
    });
  })
  .catch((err) => {
    console.log('Database connection error:', err.message);
  });

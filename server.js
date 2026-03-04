import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import cors from 'cors';
import route from './route/route.js';

dns.setServers(['1.1.1.1', '8.8.8.8']);

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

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

import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.middleware.js';
import {
  getProfileCollection,
  getProfileDashboard,
  updateProfile,
  updateProfileAvatar,
  uploadProfileAvatar,
} from '../controller/profile.controller.js';

const profileRouter = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const avatarDir = path.join(__dirname, '..', 'uploads', 'avatars');
fs.mkdirSync(avatarDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, avatarDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '') || '.jpg';
    const safeUser = String(req.user?.userId || req.user?.sub || 'user');
    cb(null, `avatar-${safeUser}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
    ];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WEBP, or HEIC images are allowed'));
    }
    return cb(null, true);
  },
});

profileRouter.get('/', requireAuth, getProfileDashboard);
profileRouter.get('/collection', requireAuth, getProfileCollection);
profileRouter.patch('/', requireAuth, updateProfile);
profileRouter.patch('/avatar', requireAuth, updateProfileAvatar);
profileRouter.post('/avatar/upload', requireAuth, upload.single('avatar'), uploadProfileAvatar);

export default profileRouter;

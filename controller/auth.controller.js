import jwt from 'jsonwebtoken';
import User from '../model/user.model.js';

const isValidEmail = (email = '') => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const createToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    {
      userId: String(user._id),
      email: user.email,
      name: user.name,
      isAdmin: Boolean(user.isAdmin),
    },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const toPublicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  isAdmin: Boolean(user.isAdmin),
  wishlist: user.wishlist || [],
  createdAt: user.createdAt,
});

export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'name, email and password are required',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid email format',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Password must be at least 6 characters',
      });
    }

    const existingUser = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        data: {},
        message: 'User already exists',
      });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password: String(password),
      wishlist: [],
    });

    const token = createToken(user);

    return res.status(201).json({
      success: true,
      data: {
        user: toPublicUser(user),
        token,
      },
      message: 'User registered successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to register user',
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'email and password are required',
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        data: {},
        message: 'Invalid credentials',
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        data: {},
        message: 'Invalid credentials',
      });
    }

    const token = createToken(user);

    return res.status(200).json({
      success: true,
      data: {
        user: toPublicUser(user),
        token,
      },
      message: 'Login successful',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to login',
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user?.userId).populate({
      path: 'wishlist',
      select: 'name images imageUrl price',
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        data: {},
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: toPublicUser(user),
      message: 'Current user profile fetched',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to fetch profile',
    });
  }
};

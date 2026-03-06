import User from '../model/user.model.js';
import jwt from 'jsonwebtoken';

const isValidEmail = (email = '') => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const generateAccessToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      fullName: user.fullName,
    },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
};

export const getSignupPage = (req, res) => {
  const wantsJson = req.accepts(['html', 'json']) === 'json';

  if (wantsJson) {
    return res.status(200).json({
      success: true,
      message: 'Signup endpoint is available',
      signupEndpoint: '/api/users/signup',
      method: 'POST',
    });
  }

  return res.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Signup</title>
  </head>
  <body>
    <main style="font-family: Arial, sans-serif; max-width: 560px; margin: 40px auto; line-height: 1.5;">
      <h1>Signup</h1>
      <p>Signup page endpoint is active.</p>
      <p>Use <code>POST /api/users/signup</code> to create a new account.</p>
    </main>
  </body>
</html>`);
};

// Signup API for signup page
export const signupUser = async (req, res) => {
  try {
    const { fullName = '', email, password } = req.body;
    const normalizedFullName = String(fullName).trim();

    if (!normalizedFullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'fullName, email and password are required',
      });
    }

    if (normalizedFullName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'fullName must be at least 2 characters',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email format',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'password must be at least 6 characters',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User already exists with this email',
      });
    }

    const { salt, hash } = await User.createPasswordCredentials(String(password));

    const user = await User.create({
      fullName: normalizedFullName,
      email,
      passwordHash: hash,
      passwordSalt: salt,
    });

    return res.status(201).json({
      success: true,
      message: 'Signup successful',
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Signup failed',
      error: error.message,
    });
  }
};

// Login API for login page
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'email and password are required',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+passwordHash +passwordSalt'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const isMatch = await user.verifyPassword(String(password));
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const token = generateAccessToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      redirectTo: '/user/my-garage',
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message,
    });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch user',
      error: error.message,
    });
  }
};

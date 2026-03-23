import jwt from 'jsonwebtoken';
import Admin from '../../model/admin.model.js';

const isValidEmail = (email = '') => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const createToken = (admin) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    {
      adminId: String(admin._id),
      email: admin.email,
      name: admin.name,
      role: admin.role || 'admin',
    },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const toPublicUser = (admin) => ({
  _id: admin._id,
  name: admin.name,
  email: admin.email,
  role: admin.role || 'admin',
  createdAt: admin.createdAt,
});

export const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'email and password are required',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        data: {},
        message: 'Invalid email format',
      });
    }

    const admin = await Admin.findOne({ email: String(email).toLowerCase().trim() }).select(
      '+password'
    );
    if (!admin) {
      return res.status(401).json({
        success: false,
        data: {},
        message: 'Invalid credentials',
      });
    }

    const isPasswordValid = await admin.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        data: {},
        message: 'Invalid credentials',
      });
    }

    const token = createToken(admin);

    return res.status(200).json({
      success: true,
      data: {
        user: toPublicUser(admin),
        token,
      },
      message: 'Admin login successful',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to login as admin',
    });
  }
};

export const adminRegister = async (req, res) => {
  try {
    const { name, email, password, role = 'admin' } = req.body;
    const bootstrapSecret = process.env.ADMIN_BOOTSTRAP_SECRET;
    const providedSecret = req.headers['x-admin-bootstrap'];

    if (bootstrapSecret) {
      if (providedSecret !== bootstrapSecret) {
        return res.status(403).json({
          success: false,
          data: {},
          message: 'Admin bootstrap not allowed',
        });
      }
    } else {
      const adminCount = await Admin.countDocuments();
      if (adminCount > 0) {
        return res.status(403).json({
          success: false,
          data: {},
          message: 'Admin bootstrap not allowed',
        });
      }
    }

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

    const existing = await Admin.findOne({ email: String(email).toLowerCase().trim() }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        data: {},
        message: 'Admin already exists',
      });
    }

    const admin = await Admin.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password: String(password),
      role: role === 'superadmin' ? 'superadmin' : 'admin',
    });

    return res.status(201).json({
      success: true,
      data: {
        user: toPublicUser(admin),
      },
      message: 'Admin registered successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: error.message || 'Unable to register admin',
    });
  }
};

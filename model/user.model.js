import mongoose from 'mongoose';
import crypto from 'crypto';

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    passwordSalt: {
      type: String,
      required: true,
      select: false,
    },
  },
  { timestamps: true }
);

userSchema.statics.hashPassword = (password, salt) => {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey.toString('hex'));
    });
  });
};

userSchema.statics.createPasswordCredentials = async (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await mongoose.model('User').hashPassword(password, salt);

  return { salt, hash };
};

userSchema.methods.verifyPassword = async function verifyPassword(password) {
  const hash = await mongoose.model('User').hashPassword(password, this.passwordSalt);

  const incoming = Buffer.from(hash, 'hex');
  const stored = Buffer.from(this.passwordHash, 'hex');

  if (incoming.length !== stored.length) {
    return false;
  }

  return crypto.timingSafeEqual(incoming, stored);
};

const User = mongoose.model('User', userSchema);

export default User;

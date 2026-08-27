const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/database');

const generateToken = (userId, role) => {
  return jwt.sign({ userId, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    let { name, email, phone, password, role, profileData } = req.body;
    if (role === 'CUSTOMER') role = 'BUYER'; // Internal mapping to DB schema

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: existingUser.email === email ? 'Email already registered' : 'Phone already registered',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: { name, email, phone, passwordHash, role },
      });

      if (role === 'FARMER') {
        await tx.farmerProfile.create({
          data: {
            userId: newUser.id,
            village: profileData?.village || '',
            district: profileData?.district || '',
            state: profileData?.state || 'Tamil Nadu',
            experience: profileData?.experience || null,
            fpoId: profileData?.fpoId || null,
          },
        });
      } else if (role === 'BUYER' || role === 'CUSTOMER') {
        await tx.buyerProfile.create({
          data: {
            userId: newUser.id,
            companyName: profileData?.companyName || null,
            buyerType: profileData?.buyerType || 'INDIVIDUAL',
          },
        });
      } else if (role === 'FPO') {
        if (!profileData?.fpoId) {
          throw new Error('FPO ID required for FPO role');
        }
        await tx.fPOProfile.create({
          data: {
            userId: newUser.id,
            fpoId: profileData.fpoId,
            designation: profileData?.designation || null,
          },
        });
      } else if (role === 'LOGISTICS') {
        await tx.logisticsProfile.create({
          data: {
            userId: newUser.id,
            companyName: profileData?.companyName || null,
          },
        });
      }

      return newUser;
    });

    const token = generateToken(user.id, user.role);

    const userWithProfile = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true, name: true, email: true, phone: true, role: true,
        farmerProfile: { select: { id: true, verificationStatus: true } },
        buyerProfile: { select: { id: true } },
        fpoProfile: { select: { id: true, fpoId: true } },
        logisticsProfile: { select: { id: true } },
      },
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: userWithProfile,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        farmerProfile: { select: { id: true, verificationStatus: true, village: true, district: true } },
        buyerProfile: { select: { id: true, buyerType: true } },
        fpoProfile: { select: { id: true, fpoId: true } },
        logisticsProfile: { select: { id: true } },
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = generateToken(user.id, user.role);

    const { passwordHash, ...safeUser } = user;

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: safeUser,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true, name: true, email: true, phone: true, role: true, createdAt: true,
        farmerProfile: {
          select: {
            id: true, farmName: true, village: true, district: true, state: true,
            experience: true, landHolding: true, verificationStatus: true,
            bio: true, profileImage: true, fpoId: true,
          },
        },
        buyerProfile: { select: { id: true, companyName: true, buyerType: true } },
        fpoProfile: { select: { id: true, fpoId: true, designation: true } },
        logisticsProfile: { select: { id: true, companyName: true } },
      },
    });
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// PUT /api/auth/profile
const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, profileData } = req.body;

    const updateData = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;

    await prisma.$transaction(async (tx) => {
      if (Object.keys(updateData).length > 0) {
        await tx.user.update({ where: { id: req.user.id }, data: updateData });
      }

      if (profileData && req.user.role === 'FARMER' && req.user.farmerProfile) {
        await tx.farmerProfile.update({
          where: { id: req.user.farmerProfile.id },
          data: {
            farmName: profileData.farmName,
            village: profileData.village,
            district: profileData.district,
            state: profileData.state,
            experience: profileData.experience,
            landHolding: profileData.landHolding,
            bio: profileData.bio,
          },
        });
      } else if (profileData && (req.user.role === 'BUYER' || req.user.role === 'CUSTOMER') && req.user.buyerProfile) {
        await tx.buyerProfile.update({
          where: { id: req.user.buyerProfile.id },
          data: {
            companyName: profileData.companyName,
            buyerType: profileData.buyerType,
          },
        });
      }
    });

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getMe, updateProfile };

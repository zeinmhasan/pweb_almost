// src/controllers/auth.controller.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Anda HARUS menambahkan ini di .env
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // --- PERBAIKAN DI SINI: ganti 'name' jadi 'username' ---
    const { email, password, username } = req.body;

    if (!email || !password || !username) {
      return res.status(400).json({ message: 'Email, password, and username are required' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // --- PERBAIKAN DI SINI: ganti 'user' jadi 'users' dan 'name' jadi 'username' ---
    const user = await prisma.users.create({
      data: {
        email,
        password: hashedPassword,
        username, // <-- ganti dari 'name'
      },
    });

    // Jangan kembalikan password
    const { password: _, ...userWithoutPassword } = user;
    res.status(201).json({ message: 'User registered successfully', data: userWithoutPassword });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Email already exists' });
    }
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // --- PERBAIKAN DI SINI: ganti 'user' jadi 'users' ---
    const user = await prisma.users.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: '1h',
    });

    res.status(200).json({ message: 'Login successful', token });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Data pengguna didapat dari middleware (res.locals.user)
    const user = res.locals.user;
    res.status(200).json({ data: user });
  } catch (error) {
    next(error);
  }
};
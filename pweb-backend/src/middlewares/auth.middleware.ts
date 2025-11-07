// src/middlewares/auth.middleware.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export const verifyToken = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];

  // --- TAMBAHKAN BLOK INI ---
  if (!token) {
    return res.status(401).json({ message: 'Unauthorized: Malformed token' });
  }
  // -------------------------

  try {
    // Sekarang TypeScript tahu 'token' 100% adalah string
    const decoded: any = jwt.verify(token, JWT_SECRET);

    const user = await prisma.users.findUnique({ // <-- Pastikan ini 'users' (jamak) jika Anda pakai skema ERD
      where: { id: decoded.userId },
      select: { id: true, email: true, username: true, created_at: true, updated_at: true }, // Sesuaikan field
    });

    if (!user) {
      return res.status(401).json({ message: 'Unauthorized: Invalid user' });
    }

    // Simpan data user di res.locals untuk digunakan controller
    res.locals.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Unauthorized: Invalid token' });
  }
};
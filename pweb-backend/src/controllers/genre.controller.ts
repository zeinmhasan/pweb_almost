// src/controllers/genre.controller.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../prisma';

export const createGenre = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Genre name is required' });
    }

    const genre = await prisma.genres.create({
      data: { name, description },
    });
    res.status(201).json({ message: 'Genre created successfully', data: genre });
  } catch (error: any) {
    // Tangani error duplikasi nama genre (P2002)
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Genre name already exists' });
    }
    next(error);
  }
};

export const getAllGenres = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const genres = await prisma.genres.findMany();
    res.status(200).json({ data: genres });
  } catch (error) {
    next(error);
  }
};

export const getGenreDetail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { genre_id } = req.params;

    // --- TAMBAHKAN PENGECEKAN INI ---
    if (!genre_id) {
      return res.status(400).json({ message: 'Genre ID is required' });
    }
    // ---------------------------------

    const genre = await prisma.genres.findUnique({
      where: { id: genre_id }, // Sekarang aman
    });

    if (!genre) {
      return res.status(404).json({ message: 'Genre not found' });
    }
    res.status(200).json({ data: genre });
  } catch (error) {
    next(error);
  }
};

export const updateGenre = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { genre_id } = req.params;
    const { name, description } = req.body;

    // --- TAMBAHKAN PENGECEKAN INI ---
    if (!genre_id) {
      return res.status(400).json({ message: 'Genre ID is required' });
    }
    // ---------------------------------

    const genre = await prisma.genres.update({
      where: { id: genre_id }, // Sekarang aman
      data: { name, description },
    });
    res.status(200).json({ message: 'Genre updated successfully', data: genre });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Genre not found' });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Genre name already exists' });
    }
    next(error);
  }
};

export const deleteGenre = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { genre_id } = req.params;

    // --- TAMBAHKAN PENGECEKAN INI ---
    if (!genre_id) {
      return res.status(400).json({ message: 'Genre ID is required' });
    }
    // ---------------------------------

    await prisma.genres.delete({
      where: { id: genre_id }, // Sekarang aman
    });
    res.status(200).json({ message: 'Genre deleted successfully' });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ message: 'Genre not found' });
    }
    if (error.code === 'P2003') {
      return res.status(400).json({ message: 'Cannot delete genre: It is still associated with books' });
    }
    next(error);
  }
};
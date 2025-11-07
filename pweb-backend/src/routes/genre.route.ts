// src/routes/genre.route.ts
import { Router } from 'express';
import {
  createGenre,
  getAllGenres,
  getGenreDetail,
  updateGenre,
  deleteGenre,
} from '../controllers/genre.controller';
import { verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Endpoint publik
router.get('/', getAllGenres);
router.get('/:genre_id', getGenreDetail);

// Endpoint terproteksi (Asumsi: hanya user terlogin/admin yang boleh)
// Sesuaikan dengan kebutuhan (mungkin perlu middleware admin)
router.post('/', verifyToken, createGenre);
router.patch('/:genre_id', verifyToken, updateGenre);
router.delete('/:genre_id', verifyToken, deleteGenre);

export default router;
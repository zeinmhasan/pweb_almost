import { Router } from 'express';
import {
  createBook,
  getAllBooks,
  getBookDetail,
  getBookByGenre,
  updateBook,
  deleteBook,
} from '../controllers/book.controller';

// Kalau perlu proteksi JWT, aktifkan middleware ini:
// import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

// Contoh: untuk operasi tulis bisa dibatasi dengan authMiddleware
// router.post('/', authMiddleware, createBook);
router.post('/', createBook);

router.get('/', getAllBooks);
router.get('/:book_id', getBookDetail);
router.get('/genre/:genre_id', getBookByGenre);

router.patch('/:book_id', updateBook);
router.delete('/:book_id', deleteBook);

export default router;

// src/routes/transaction.route.ts
import { Router } from 'express';
import {
  createTransaction,
  getAllTransactions,
  getTransactionDetail,
  getTransactionStatistics,
} from '../controllers/transaction.controller';
import { verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Semua endpoint transaksi dilindungi oleh verifyToken
// User harus login untuk mengakses ini

// PENTING: '/statistics' harus didefinisikan SEBELUM '/:transaction_id'
// agar 'statistics' tidak dianggap sebagai 'transaction_id'
router.get('/statistics', verifyToken, getTransactionStatistics);

router.post('/', verifyToken, createTransaction);
router.get('/', verifyToken, getAllTransactions);
router.get('/:transaction_id', verifyToken, getTransactionDetail);

export default router;
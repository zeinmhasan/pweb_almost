// src/controllers/transaction.controller.ts
import { Request, Response, NextFunction } from 'express';
import prisma from '../prisma';

/**
 * Endpoint untuk membuat transaksi baru (pembelian buku).
 * Ini menggunakan Prisma Transaction ($transaction) untuk memastikan
 * semua operasi (cek stok, buat order, kurangi stok) berhasil
 * atau semuanya akan dibatalkan (rollback).
 */
export const createTransaction = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Ambil ID user dari token yang sudah diverifikasi
    const userId = res.locals.user.id;
    
    // Ambil list item dari body. Format: { "items": [{ "book_id": "...", "quantity": 1 }, ...] }
    const { items } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Items array is required and cannot be empty' });
    }

    // Hitung total item untuk disimpan di tabel 'orders'
    const totalItems = items.reduce((sum, item) => sum + (item.quantity || 0), 0);

    // Mulai database transaction
    const order = await prisma.$transaction(async (tx) => {
      // 1. Cek stok untuk semua buku dalam transaksi
      for (const item of items) {
        if (!item.book_id || !item.quantity) {
          throw new Error('Setiap item harus memiliki book_id dan quantity');
        }
        
        const book = await tx.books.findUniqueOrThrow({
          where: { id: item.book_id },
        });

        if (book.stock_quantity < item.quantity) {
          throw new Error(`Stok tidak cukup untuk buku: ${book.title}`);
        }
      }

      // 2. Buat record 'orders' (pesanan utama)
      const createdOrder = await tx.orders.create({
        data: {
          user_id: userId,
          quantity: totalItems, // Total semua item yang dibeli
        },
      });

      // 3. Buat record 'order_items' (detail item)
      await tx.order_items.createMany({
        data: items.map((item) => ({
          order_id: createdOrder.id,
          book_id: item.book_id,
          quantity: item.quantity,
        })),
      });

      // 4. Kurangi stok buku
      for (const item of items) {
        await tx.books.update({
          where: { id: item.book_id },
          data: {
            stock_quantity: {
              decrement: item.quantity,
            },
          },
        });
      }

      return createdOrder;
    });

    res.status(201).json({ message: 'Transaction created successfully', data: order });

  } catch (error: any) {
    // Jika error dilempar dari dalam $transaction (misal, stok tidak cukup)
    if (error.message.startsWith('Stok tidak cukup') || error.message.startsWith('Setiap item')) {
      return res.status(400).json({ message: error.message });
    }
    // Jika buku tidak ditemukan
    if (error.code === 'P2025' || error.name === 'NotFoundError') {
        return res.status(404).json({ message: 'Salah satu buku tidak ditemukan' });
    }
    next(error);
  }
};

/**
 * Endpoint untuk melihat list transaksi MILIK user yang sedang login
 */
export const getAllTransactions = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = res.locals.user.id;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const transactions = await prisma.orders.findMany({
      where: { user_id: userId }, // Filter hanya untuk user ini
      skip,
      take: limit,
      include: {
        order_items: {
          include: {
            book: true, // Tampilkan detail buku di tiap item
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    const totalTransactions = await prisma.orders.count({
        where: { user_id: userId }
    });

    res.status(200).json({ 
        data: transactions,
        meta: {
            page,
            limit,
            totalItems: totalTransactions,
            totalPages: Math.ceil(totalTransactions / limit)
        }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Endpoint untuk melihat detail satu transaksi
 */
export const getTransactionDetail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = res.locals.user.id;
    const { transaction_id } = req.params;

    if (!transaction_id) {
        return res.status(400).json({ message: 'Transaction ID is required' });
    }

    const transaction = await prisma.orders.findFirst({
      where: {
        id: transaction_id,
        user_id: userId, // Keamanan: user hanya bisa lihat miliknya
      },
      include: {
        user: { 
            select: { id: true, username: true, email: true }
        },
        order_items: {
          include: {
            book: true,
          },
        },
      },
    });

    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    res.status(200).json({ data: transaction });
  } catch (error) {
    next(error);
  }
};

/**
 * Endpoint untuk melihat statistik penjualan (GLOBAL/ADMIN)
 */
export const getTransactionStatistics = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const allOrders = await prisma.orders.findMany({
        include: {
          order_items: {
            include: {
              book: { select: { price: true } }
            }
          }
        }
      });

    const totalTransactions = allOrders.length;

    let totalRevenue = 0;
    allOrders.forEach(order => {
        const orderTotal = order.order_items.reduce((sum, item) => {
            const price = item.book?.price || 0;
            return sum + (price * item.quantity);
        }, 0);
        totalRevenue += orderTotal;
    });

    const averageTransactionValue = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;

    const items = await prisma.order_items.findMany({
        include: {
          book: {
            include: {
              genre: { select: { name: true } }
            }
          }
        }
    });

    const genreSales: { [key: string]: number } = {};
    items.forEach(item => {
        const genreName = item.book?.genre?.name;
        if (genreName) {
            genreSales[genreName] = (genreSales[genreName] || 0) + item.quantity;
        }
    });
    
    const sortedGenres = Object.entries(genreSales).sort(([, a], [, b]) => a - b);

    // --- INI PERBAIKANNYA ---
    const leastSold = sortedGenres[0];
    const mostSold = sortedGenres[sortedGenres.length - 1];

    const leastSoldGenre = leastSold || ['N/A', 0];
    const mostSoldGenre = mostSold || ['N/A', 0];

    res.status(200).json({
      data: {
        totalTransactions,
        averageTransactionValue,
        totalRevenue,
        mostSoldGenre: {
            name: mostSoldGenre[0],
            itemsSold: mostSoldGenre[1]
        },
        leastSoldGenre: {
            name: leastSoldGenre[0],
            itemsSold: leastSoldGenre[1]
        },
        allGenreSales: genreSales
      }
    });

  } catch (error) {
    next(error);
  }
};
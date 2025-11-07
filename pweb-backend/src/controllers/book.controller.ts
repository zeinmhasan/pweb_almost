import { Request, Response } from 'express';
import prisma from '../prisma';

// --- utils ---
function parsePagination(q: any) {
  const page = Math.max(parseInt(String(q.page || 1)), 1);
  const limit = Math.min(Math.max(parseInt(String(q.limit || 10)), 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function buildWhere(q: any, extra: Record<string, any> = {}) {
  const where: any = {
    deleted_at: null, // soft delete filter
    ...extra,
  };

  const kw = q.q ? String(q.q) : '';
  if (kw) {
    where.OR = [
      { title: { contains: kw, mode: 'insensitive' } },
      { writer: { contains: kw, mode: 'insensitive' } },
      { publisher: { contains: kw, mode: 'insensitive' } },
      { description: { contains: kw, mode: 'insensitive' } },
    ];
  }

  // filter price
  if (q.minPrice) {
    where.price = { ...(where.price || {}), gte: Number(q.minPrice) };
  }
  if (q.maxPrice) {
    where.price = { ...(where.price || {}), lte: Number(q.maxPrice) };
  }

  // filter stock
  if (typeof q.inStock !== 'undefined') {
    const yes = String(q.inStock).toLowerCase();
    if (yes === 'true' || yes === '1') {
      where.stock_quantity = { gt: 0 };
    }
  }

  // filter year/publisher/writer (opsional)
  if (q.yearFrom) {
    where.publication_year = { ...(where.publication_year || {}), gte: Number(q.yearFrom) };
  }
  if (q.yearTo) {
    where.publication_year = { ...(where.publication_year || {}), lte: Number(q.yearTo) };
  }
  if (q.publisher) {
    where.publisher = { contains: String(q.publisher), mode: 'insensitive' };
  }
  if (q.writer) {
    where.writer = { contains: String(q.writer), mode: 'insensitive' };
  }

  return where;
}

function buildOrderBy(sortRaw: any) {
  const sort = String(sortRaw || '').trim();
  if (!sort) return [{ created_at: 'desc' as const }];
  const desc = sort.startsWith('-');
  const field = desc ? sort.slice(1) : sort;
  const allowed = ['created_at', 'price', 'title', 'stock_quantity', 'publication_year'];
  if (!allowed.includes(field)) return [{ created_at: 'desc' as const }];
  return [{ [field]: (desc ? 'desc' : 'asc') as 'asc' | 'desc' }];
}

// --- handlers ---

// POST /books
export const createBook = async (req: Request, res: Response) => {
  try {
    const {
      title, writer, publisher, publication_year,
      description, price, stock_quantity, genre_id,
    } = req.body;

    // validasi minimum
    if (!title || !writer || !publisher || !publication_year || !genre_id) {
      return res.status(400).json({ message: 'title, writer, publisher, publication_year, genre_id are required' });
    }

    // pastikan genre ada & belum soft-deleted
    const genre = await prisma.genres.findFirst({
      where: { id: String(genre_id), deleted_at: null },
      select: { id: true },
    });
    if (!genre) return res.status(400).json({ message: 'Invalid genre_id' });

    // cek duplikasi judul (yang belum dihapus)
    const dup = await prisma.books.findFirst({
      where: { title: String(title), deleted_at: null },
      select: { id: true },
    });
    if (dup) return res.status(409).json({ message: 'Book title already exists' });

    const book = await prisma.books.create({
      data: {
        title: String(title),
        writer: String(writer),
        publisher: String(publisher),
        publication_year: Number(publication_year),
        description: description ?? null,
        price: Number(price ?? 0),
        stock_quantity: Number(stock_quantity ?? 0),
        genre_id: String(genre_id),
      },
    });

    return res.status(201).json({ message: 'Book created', data: book });
  } catch (err: any) {
    console.error(err);
    if (err.code === 'P2002' && err.meta?.target?.includes('title')) {
      return res.status(409).json({ message: 'Book title already exists' });
    }
    return res.status(500).json({ message: 'Internal server error' });
  }
};

// GET /books
export const getAllBooks = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const where = buildWhere(req.query);
    const orderBy = buildOrderBy(req.query.sort);

    const [items, total] = await Promise.all([
      prisma.books.findMany({
        where,
        skip, take: limit, orderBy,
        include: { genre: true },
      }),
      prisma.books.count({ where }),
    ]);

    return res.json({
      data: items,
      meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

// GET /books/:book_id
export const getBookDetail = async (req: Request, res: Response) => {
  try {
    const { book_id } = req.params;
    const book = await prisma.books.findFirst({
      where: { id: String(book_id), deleted_at: null },
      include: { genre: true },
    });
    if (!book) return res.status(404).json({ message: 'Book not found' });
    return res.json({ data: book });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

// GET /books/genre/:genre_id
export const getBookByGenre = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { genre_id } = req.params;

    // optional: hanya genre aktif
    const genre = await prisma.genres.findFirst({
      where: { id: String(genre_id), deleted_at: null },
      select: { id: true },
    });
    if (!genre) return res.status(404).json({ message: 'Genre not found' });

    const where = buildWhere(req.query, { genre_id: String(genre_id) });
    const orderBy = buildOrderBy(req.query.sort);

    const [items, total] = await Promise.all([
      prisma.books.findMany({
        where,
        skip, take: limit, orderBy,
        include: { genre: true },
      }),
      prisma.books.count({ where }),
    ]);

    return res.json({
      data: items,
      meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

// PATCH /books/:book_id
export const updateBook = async (req: Request, res: Response) => {
  try {
    const { book_id } = req.params;
    const payload = req.body;

    const existing = await prisma.books.findFirst({
      where: { id: String(book_id), deleted_at: null },
    });
    if (!existing) return res.status(404).json({ message: 'Book not found' });

    // jika ubah title, pastikan tidak duplikat (hanya yg belum deleted)
    if (payload.title && payload.title !== existing.title) {
      const dup = await prisma.books.findFirst({
        where: {
          title: String(payload.title),
          deleted_at: null,
          NOT: { id: String(book_id) },
        },
        select: { id: true },
      });
      if (dup) return res.status(409).json({ message: 'Book title already exists' });
    }

    // jika ubah genre, pastikan genre valid
    if (typeof payload.genre_id !== 'undefined' && payload.genre_id !== existing.genre_id) {
      const genre = await prisma.genres.findFirst({
        where: { id: String(payload.genre_id), deleted_at: null },
        select: { id: true },
      });
      if (!genre) return res.status(400).json({ message: 'Invalid genre_id' });
    }

    const updated = await prisma.books.update({
      where: { id: String(book_id) },
      data: {
        title: typeof payload.title !== 'undefined' ? String(payload.title) : existing.title,
        writer: typeof payload.writer !== 'undefined' ? String(payload.writer) : existing.writer,
        publisher: typeof payload.publisher !== 'undefined' ? String(payload.publisher) : existing.publisher,
        publication_year: typeof payload.publication_year !== 'undefined'
          ? Number(payload.publication_year) : existing.publication_year,
        description: typeof payload.description !== 'undefined' ? payload.description : existing.description,
        price: typeof payload.price !== 'undefined' ? Number(payload.price) : existing.price,
        stock_quantity: typeof payload.stock_quantity !== 'undefined'
          ? Number(payload.stock_quantity) : existing.stock_quantity,
        genre_id: typeof payload.genre_id !== 'undefined' ? String(payload.genre_id) : existing.genre_id,
      },
      include: { genre: true },
    });

    return res.json({ message: 'Book updated', data: updated });
  } catch (err: any) {
    console.error(err);
    if (err.code === 'P2002' && err.meta?.target?.includes('title')) {
      return res.status(409).json({ message: 'Book title already exists' });
    }
    return res.status(500).json({ message: 'Internal server error' });
  }
};

// DELETE /books/:book_id  (soft delete)
export const deleteBook = async (req: Request, res: Response) => {
  try {
    const { book_id } = req.params;

    const book = await prisma.books.findUnique({ where: { id: String(book_id) } });
    if (!book || book.deleted_at) {
      return res.status(404).json({ message: 'Book not found' });
    }

    await prisma.books.update({
      where: { id: String(book_id) },
      data: { deleted_at: new Date() },
    });

    return res.json({ message: 'Book deleted (soft delete)' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

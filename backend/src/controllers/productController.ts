import { Request, Response } from 'express';
import crypto from 'crypto';
import pool, { withTx } from '../config/db';
import {
  idParamSchema,
  createProductSchema,
  updateProductSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  updateOrderStatusSchema,
} from '../validators/productSchema';

const actorOf = (req: Request) => ({
  id: req.user!.id,
  role: req.user!.role,
  email: req.user!.email,
  ip: req.ip ?? '0.0.0.0',
});

const PRODUCT_COLS = `
  id, nama_barang, kategori, COALESCE(specs, '') AS specs,
  COALESCE(deskripsi_barang, '') AS deskripsi_barang,
  harga_jual::int AS harga_jual, stok::int AS stok,
  COALESCE(satuan, 'Pcs') AS satuan, COALESCE(image_url, '') AS image_url,
  tersedia
`;

// GET /products  (Publik)
export const listProducts = async (_req: Request, res: Response): Promise<void> => {
  try {
    const r = await pool.query(`SELECT ${PRODUCT_COLS} FROM products ORDER BY nama_barang ASC`);
    res.json({ data: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /products  (Admin)
export const createProduct = async (req: Request, res: Response): Promise<void> => {
  const body = createProductSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const { nama_barang, kategori, specs, deskripsi_barang, harga_jual, stok, satuan, image_url, tersedia } = body.data;
  const isAvailable = tersedia ?? stok > 0;

  try {
    const created = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `INSERT INTO products (nama_barang, kategori, specs, deskripsi_barang, harga_jual, stok, satuan, image_url, tersedia)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING ${PRODUCT_COLS}`,
        [nama_barang, kategori, specs, deskripsi_barang, harga_jual, stok, satuan, image_url, isAvailable]
      );
      return r.rows[0];
    });
    res.status(201).json({ message: 'Produk berhasil ditambahkan', data: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /products/:id  (Admin)
export const updateProduct = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateProductSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }

  const data = { ...body.data };
  if (data.stok !== undefined && data.tersedia === undefined) {
    data.tersedia = data.stok > 0;
  }

  const fields = Object.entries(data).filter(([, v]) => v !== undefined);
  const sets = fields.map(([k], i) => `${k} = $${i + 2}`).join(', ');
  const values = fields.map(([, v]) => v);

  try {
    const updated = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE products SET ${sets} WHERE id = $1 RETURNING ${PRODUCT_COLS}`,
        [id.data.id, ...values]
      );
      return r.rows[0] ?? null;
    });
    if (!updated) {
      res.status(404).json({ message: 'Produk tidak ditemukan' });
      return;
    }
    res.json({ message: 'Produk berhasil diperbarui', data: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// DELETE /products/:id  (Admin)
export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }

  try {
    const deleted = await withTx(actorOf(req), async (c) => {
      const r = await c.query('DELETE FROM products WHERE id = $1 RETURNING id, nama_barang', [id.data.id]);
      return r.rows[0] ?? null;
    });
    if (!deleted) {
      res.status(404).json({ message: 'Produk tidak ditemukan' });
      return;
    }
    res.json({ message: 'Produk berhasil dihapus', data: deleted });
  } catch (err: any) {
    if (err?.code === '23503') {
      res.status(409).json({ message: 'Produk memiliki riwayat pesanan dan tidak dapat dihapus' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// POST /products/orders  (User / Customer)
export const createProductOrder = async (req: Request, res: Response): Promise<void> => {
  const body = createOrderSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const { product_id, qty } = body.data;
  const userId = req.user!.id;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const prodRes = await c.query(`SELECT ${PRODUCT_COLS} FROM products WHERE id = $1 FOR UPDATE`, [product_id]);
      const prod = prodRes.rows[0];
      if (!prod) return { error: [404, 'Produk tidak ditemukan'] as const };
      if (!prod.tersedia || prod.stok <= 0) {
        return { error: [409, 'Stok produk sedang habis'] as const };
      }
      if (prod.stok < qty) {
        return { error: [409, `Stok tidak mencukupi (tersisa ${prod.stok} ${prod.satuan})`] as const };
      }

      const userRes = await c.query(
        'SELECT full_name, no_whatsapp FROM users WHERE user_id = $1 AND is_active = TRUE',
        [userId]
      );
      const cust = userRes.rows[0];
      if (!cust) return { error: [401, 'Akun customer tidak aktif'] as const };

      const nextStok = prod.stok - qty;
      const updatedProd = (
        await c.query(
          `UPDATE products SET stok = $2, tersedia = $3 WHERE id = $1 RETURNING ${PRODUCT_COLS}`,
          [product_id, nextStok, nextStok > 0]
        )
      ).rows[0];

      const orderCode = `PRD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const totalHarga = prod.harga_jual * qty;

      const orderRes = await c.query(
        `INSERT INTO product_orders
           (order_code, product_id, customer_id, customer_name, customer_phone,
            nama_barang, kategori, qty, harga_satuan, total_harga, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
         RETURNING id, order_code, customer_name, customer_phone, nama_barang, kategori,
                   qty::int AS qty, harga_satuan::int AS harga_satuan, total_harga::int AS total_harga,
                   status, created_at`,
        [
          orderCode,
          product_id,
          userId,
          cust.full_name,
          cust.no_whatsapp,
          prod.nama_barang,
          prod.kategori,
          qty,
          prod.harga_jual,
          totalHarga,
        ]
      );

      return { order: orderRes.rows[0], product: updatedProd };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }

    res.status(201).json({
      message: 'Pesanan produk berhasil dibuat',
      data: out,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// GET /products/orders  (Admin, SuperAdmin)
export const listProductOrders = async (req: Request, res: Response): Promise<void> => {
  const q = listOrdersQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }
  const { page, limit, status, kategori, search, startDate, endDate } = q.data;

  const conditions: string[] = [];
  const params: unknown[] = [];
  const add = (val: unknown) => {
    params.push(val);
    return `$${params.length}`;
  };

  if (status !== 'all') conditions.push(`status = ${add(status)}`);
  if (kategori !== 'all') conditions.push(`kategori = ${add(kategori)}`);
  if (search) {
    const p = add(`%${search}%`);
    conditions.push(`(order_code ILIKE ${p} OR customer_name ILIKE ${p} OR customer_phone ILIKE ${p} OR nama_barang ILIKE ${p})`);
  }
  if (startDate) conditions.push(`(created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${add(startDate)}::date`);
  if (endDate) conditions.push(`(created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${add(endDate)}::date`);

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const summarySql = `
      SELECT COUNT(*)::int AS total_orders,
             COALESCE(SUM(qty) FILTER (WHERE status <> 'dibatalkan'), 0)::int AS total_qty,
             COALESCE(SUM(total_harga) FILTER (WHERE status = 'selesai'), 0)::int AS total_revenue,
             COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_count
      FROM product_orders ${where}`;

    const listSql = `
      SELECT id, order_code, customer_name, customer_phone, nama_barang, kategori,
             qty::int AS qty, harga_satuan::int AS harga_satuan, total_harga::int AS total_harga,
             status, created_at
      FROM product_orders ${where}
      ORDER BY created_at DESC
      LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`;

    const [sumRes, listRes] = await Promise.all([
      pool.query(summarySql, params.slice(0, params.length - 2)),
      pool.query(listSql, params),
    ]);

    const s = sumRes.rows[0];
    const total = Number(s?.total_orders || 0);

    res.json({
      data: listRes.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalOrders: total,
        totalQty: Number(s?.total_qty || 0),
        totalRevenue: Number(s?.total_revenue || 0),
        pendingCount: Number(s?.pending_count || 0),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

// PATCH /products/orders/:id/status  (Admin)
export const updateProductOrderStatus = async (req: Request, res: Response): Promise<void> => {
  const id = idParamSchema.safeParse(req.params);
  if (!id.success) {
    res.status(400).json({ message: id.error.issues[0].message });
    return;
  }
  const body = updateOrderStatusSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: body.error.issues[0].message });
    return;
  }
  const nextStatus = body.data.status;

  try {
    const out = await withTx(actorOf(req), async (c) => {
      const ordRes = await c.query(
        'SELECT id, product_id, qty::int AS qty, status FROM product_orders WHERE id = $1 FOR UPDATE',
        [id.data.id]
      );
      const ord = ordRes.rows[0];
      if (!ord) return { error: [404, 'Pesanan produk tidak ditemukan'] as const };
      if (ord.status === nextStatus) return { order: ord };

      if (ord.status !== 'dibatalkan' && nextStatus === 'dibatalkan') {
        await c.query(
          'UPDATE products SET stok = stok + $2, tersedia = TRUE WHERE id = $1',
          [ord.product_id, ord.qty]
        );
      } else if (ord.status === 'dibatalkan' && nextStatus !== 'dibatalkan') {
        const prodRes = await c.query('SELECT stok::int AS stok FROM products WHERE id = $1 FOR UPDATE', [ord.product_id]);
        const prod = prodRes.rows[0];
        if (!prod || prod.stok < ord.qty) {
          return { error: [409, 'Stok produk tidak mencukupi untuk mengaktifkan pesanan kembali'] as const };
        }
        await c.query(
          'UPDATE products SET stok = stok - $2, tersedia = (stok - $2) > 0 WHERE id = $1',
          [ord.product_id, ord.qty]
        );
      }

      const updRes = await c.query(
        `UPDATE product_orders SET status = $2 WHERE id = $1
         RETURNING id, order_code, customer_name, customer_phone, nama_barang, kategori,
                   qty::int AS qty, harga_satuan::int AS harga_satuan, total_harga::int AS total_harga,
                   status, created_at`,
        [id.data.id, nextStatus]
      );
      return { order: updRes.rows[0] };
    });

    if ('error' in out && out.error) {
      res.status(out.error[0]).json({ message: out.error[1] });
      return;
    }
    res.json({ message: 'Status pesanan produk diperbarui', data: out.order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};

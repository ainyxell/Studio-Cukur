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

interface ProductSchemaMeta {
  table: 'products' | 'product';
  idCol: string;
  nameCol: string;
  catCol: string;
  specsCol: string | null;
  descCol: string | null;
  priceCol: string;
  stockCol: string;
  unitCol: string | null;
  imageCol: string | null;
  availCol: string | null;
}

let cachedProductMeta: ProductSchemaMeta | null = null;

async function getProductMeta(): Promise<ProductSchemaMeta> {
  if (cachedProductMeta) return cachedProductMeta;

  const r = await pool.query<{ table_name: string; column_name: string }>(
    `SELECT table_name, column_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name IN ('products', 'product')`
  );

  const table: 'products' | 'product' = r.rows.some((x) => x.table_name === 'products')
    ? 'products'
    : 'product';
  const cols = new Set(r.rows.filter((x) => x.table_name === table).map((x) => x.column_name));
  if (cols.size === 0) {
    throw new Error('Tabel products / product tidak ditemukan di database');
  }

  const pick = (candidates: string[]): string | null => candidates.find((c) => cols.has(c)) ?? null;

  cachedProductMeta = {
    table,
    idCol: pick(['id', 'product_id']) ?? 'id',
    nameCol: pick(['nama_barang', 'nama_produk', 'nama', 'name']) ?? 'nama_barang',
    catCol: pick(['kategori', 'category']) ?? 'kategori',
    specsCol: pick(['specs', 'spesifikasi']),
    descCol: pick(['deskripsi_barang', 'deskripsi', 'description']),
    priceCol: pick(['harga_jual', 'harga', 'price']) ?? 'harga_jual',
    stockCol: pick(['stok', 'stock', 'jumlah']) ?? 'stok',
    unitCol: pick(['satuan', 'unit']),
    imageCol: pick(['image_url', 'gambar_url', 'image']),
    availCol: pick(['tersedia', 'is_active', 'aktif']),
  };
  return cachedProductMeta;
}

function selectCols(m: ProductSchemaMeta): string {
  return [
    `${m.idCol} AS id`,
    `${m.nameCol} AS nama_barang`,
    `${m.catCol} AS kategori`,
    m.specsCol ? `COALESCE(${m.specsCol}, '') AS specs` : `'' AS specs`,
    m.descCol ? `COALESCE(${m.descCol}, '') AS deskripsi_barang` : `'' AS deskripsi_barang`,
    `${m.priceCol}::int AS harga_jual`,
    `${m.stockCol}::int AS stok`,
    m.unitCol ? `COALESCE(${m.unitCol}, 'Pcs') AS satuan` : `'Pcs' AS satuan`,
    m.imageCol ? `COALESCE(${m.imageCol}, '') AS image_url` : `'' AS image_url`,
    m.availCol ? `${m.availCol} AS tersedia` : `(${m.stockCol} > 0) AS tersedia`,
  ].join(', ');
}

// GET /products  (Publik)
export const listProducts = async (_req: Request, res: Response): Promise<void> => {
  try {
    const m = await getProductMeta();
    const r = await pool.query(`SELECT ${selectCols(m)} FROM ${m.table} ORDER BY ${m.nameCol} ASC`);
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
    const m = await getProductMeta();
    const pairs: Array<[string, unknown]> = [
      [m.nameCol, nama_barang],
      [m.catCol, kategori],
      [m.priceCol, harga_jual],
      [m.stockCol, stok],
    ];
    if (m.specsCol) pairs.push([m.specsCol, specs]);
    if (m.descCol) pairs.push([m.descCol, deskripsi_barang]);
    if (m.unitCol) pairs.push([m.unitCol, satuan]);
    if (m.imageCol) pairs.push([m.imageCol, image_url]);
    if (m.availCol) pairs.push([m.availCol, isAvailable]);

    const colNames = pairs.map(([c]) => c).join(', ');
    const placeholders = pairs.map((_, i) => `$${i + 1}`).join(', ');
    const values = pairs.map(([, v]) => v);

    const created = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `INSERT INTO ${m.table} (${colNames}) VALUES (${placeholders}) RETURNING ${selectCols(m)}`,
        values
      );
      return r.rows[0];
    });
    res.status(201).json({ message: 'Produk berhasil ditambahkan', data: created });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nama produk sudah terdaftar' });
      return;
    }
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
};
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

  try {
    const m = await getProductMeta();
    const colMap: Record<string, string | null> = {
      nama_barang: m.nameCol,
      kategori: m.catCol,
      specs: m.specsCol,
      deskripsi_barang: m.descCol,
      harga_jual: m.priceCol,
      stok: m.stockCol,
      satuan: m.unitCol,
      image_url: m.imageCol,
      tersedia: m.availCol,
    };

    const fields = Object.entries(data)
      .filter(([k, v]) => v !== undefined && colMap[k])
      .map(([k, v]) => [colMap[k]!, v] as const);

    if (fields.length === 0) {
      res.status(400).json({ message: 'Tidak ada kolom valid untuk diperbarui' });
      return;
    }

    const sets = fields.map(([col], i) => `${col} = $${i + 2}`).join(', ');
    const values = fields.map(([, v]) => v);

    const updated = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `UPDATE ${m.table} SET ${sets}, updated_at = now() WHERE ${m.idCol} = $1 RETURNING ${selectCols(m)}`,
        [id.data.id, ...values]
      );
      return r.rows[0] ?? null;
    });
    if (!updated) {
      res.status(404).json({ message: 'Produk tidak ditemukan' });
      return;
    }
    res.json({ message: 'Produk berhasil diperbarui', data: updated });
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ message: 'Nama produk sudah terdaftar' });
      return;
    }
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
    const m = await getProductMeta();
    const deleted = await withTx(actorOf(req), async (c) => {
      const r = await c.query(
        `DELETE FROM ${m.table} WHERE ${m.idCol} = $1 RETURNING ${m.idCol} AS id, ${m.nameCol} AS nama_barang`,
        [id.data.id]
      );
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
    const m = await getProductMeta();
    const out = await withTx(actorOf(req), async (c) => {
      const prodRes = await c.query(
        `SELECT ${selectCols(m)} FROM ${m.table} WHERE ${m.idCol} = $1 FOR UPDATE`,
        [product_id]
      );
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
      const availAssign = m.availCol ? `, ${m.availCol} = $3` : '';
      const updParams = m.availCol ? [product_id, nextStok, nextStok > 0] : [product_id, nextStok];
      const updatedProd = (
        await c.query(
          `UPDATE ${m.table} SET ${m.stockCol} = $2${availAssign}, updated_at = now() WHERE ${m.idCol} = $1 RETURNING ${selectCols(m)}`,
          updParams
        )
      ).rows[0];

      const orderCode = `PRD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const totalHarga = prod.harga_jual * qty;

      const orderRes = await c.query(
        `INSERT INTO product_orders
           (order_code, product_id, user_id, customer_name, customer_phone,
            nama_barang, kategori, qty, harga_satuan, total_harga, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
         RETURNING order_id AS id, order_code, customer_name, customer_phone, nama_barang, kategori,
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

      const order = orderRes.rows[0];
      const pesanNotif = [
        `Pesanan produk baru ${orderCode}`,
        `Pelanggan: ${cust.full_name} (${cust.no_whatsapp})`,
        `Produk: ${prod.nama_barang} x${qty}`,
        `Total: Rp${totalHarga.toLocaleString('id-ID')}`,
      ].join('\n');

      await c.query(
        `INSERT INTO notifikasi (jenis, tujuan, isi_pesan, booking_id)
         SELECT 'PesananProduk', s.telegram_chat_id, LEFT($1, 500), NULL
         FROM setting_operasional s
         WHERE s.setting_id = 1
           AND s.telegram_chat_id IS NOT NULL
           AND s.telegram_chat_id <> ''`,
        [pesanNotif]
      );

      return { order, product: updatedProd };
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

function buildOrderWhere(q: {
  status: string;
  kategori: string;
  search?: string;
  startDate?: string;
  endDate?: string;
}) {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const add = (val: unknown) => {
    params.push(val);
    return `$${params.length}`;
  };

  if (q.status !== 'all') conditions.push(`status = ${add(q.status)}`);
  if (q.kategori !== 'all') conditions.push(`kategori = ${add(q.kategori)}`);
  if (q.search) {
    const p = add(`%${q.search}%`);
    conditions.push(`(order_code ILIKE ${p} OR customer_name ILIKE ${p} OR customer_phone ILIKE ${p} OR nama_barang ILIKE ${p})`);
  }
  if (q.startDate) conditions.push(`(created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${add(q.startDate)}::date`);
  if (q.endDate) conditions.push(`(created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${add(q.endDate)}::date`);

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

// GET /products/orders/export  (Admin, SuperAdmin)
export const exportProductOrders = async (req: Request, res: Response): Promise<void> => {
  const q = listOrdersQuerySchema.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ message: q.error.issues[0].message });
    return;
  }
  const { where, params } = buildOrderWhere(q.data);
  try {
    const r = await pool.query(
      `SELECT order_id AS id, order_code, customer_name, customer_phone, nama_barang, kategori,
              qty::int AS qty, harga_satuan::int AS harga_satuan, total_harga::int AS total_harga,
              status, created_at
       FROM product_orders ${where}
       ORDER BY created_at DESC`,
      params
    );
    res.json({ data: r.rows });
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
  const { page, limit } = q.data;
  const { where, params } = buildOrderWhere(q.data);

  try {
    const summarySql = `
      SELECT COUNT(*)::int AS total_orders,
             COALESCE(SUM(qty) FILTER (WHERE status <> 'dibatalkan'), 0)::int AS total_qty,
             COALESCE(SUM(total_harga) FILTER (WHERE status = 'selesai'), 0)::int AS total_revenue,
             COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_count
      FROM product_orders ${where}`;

    const limitParam = `$${params.length + 1}`;
    const offsetParam = `$${params.length + 2}`;
    const listSql = `
      SELECT order_id AS id, order_code, customer_name, customer_phone, nama_barang, kategori,
             qty::int AS qty, harga_satuan::int AS harga_satuan, total_harga::int AS total_harga,
             status, created_at
      FROM product_orders ${where}
      ORDER BY created_at DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}`;

    const [sumRes, listRes] = await Promise.all([
      pool.query(summarySql, params),
      pool.query(listSql, [...params, limit, (page - 1) * limit]),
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
    const m = await getProductMeta();
    const out = await withTx(actorOf(req), async (c) => {
      const ordRes = await c.query(
        'SELECT order_id AS id, product_id, qty::int AS qty, status FROM product_orders WHERE order_id = $1 FOR UPDATE',
        [id.data.id]
      );
      const ord = ordRes.rows[0];
      if (!ord) return { error: [404, 'Pesanan produk tidak ditemukan'] as const };
      if (ord.status === nextStatus) return { order: ord };

      if (ord.status !== 'dibatalkan' && nextStatus === 'dibatalkan') {
        const availRestore = m.availCol ? `, ${m.availCol} = TRUE` : '';
        await c.query(
          `UPDATE ${m.table} SET ${m.stockCol} = ${m.stockCol} + $2${availRestore}, updated_at = now() WHERE ${m.idCol} = $1`,
          [ord.product_id, ord.qty]
        );
      } else if (ord.status === 'dibatalkan' && nextStatus !== 'dibatalkan') {
        const prodRes = await c.query(
          `SELECT ${m.stockCol}::int AS stok FROM ${m.table} WHERE ${m.idCol} = $1 FOR UPDATE`,
          [ord.product_id]
        );
        const prod = prodRes.rows[0];
        if (!prod || prod.stok < ord.qty) {
          return { error: [409, 'Stok produk tidak mencukupi untuk mengaktifkan pesanan kembali'] as const };
        }
        const availDeduct = m.availCol ? `, ${m.availCol} = (${m.stockCol} - $2) > 0` : '';
        await c.query(
          `UPDATE ${m.table} SET ${m.stockCol} = ${m.stockCol} - $2${availDeduct}, updated_at = now() WHERE ${m.idCol} = $1`,
          [ord.product_id, ord.qty]
        );
      }

      const updRes = await c.query(
        `UPDATE product_orders SET status = $2, updated_at = now() WHERE order_id = $1
         RETURNING order_id AS id, order_code, customer_name, customer_phone, nama_barang, kategori,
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

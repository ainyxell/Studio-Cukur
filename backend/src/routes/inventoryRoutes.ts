import { Router } from 'express';
import auth, { requireRole } from '../middleware/auth';
import {
  listInventory,
  createInventory,
  updateInventory,
  deleteInventory,
} from '../controllers/inventoryController';

const router = Router();

// Semua endpoint inventaris khusus Admin & SuperAdmin
router.use(auth, requireRole('Admin', 'SuperAdmin'));

/**
 * @openapi
 * /api/v1/inventories:
 *   get:
 *     summary: Daftar barang inventaris (Admin, SuperAdmin)
 *     tags: [Inventories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: kategori
 *         schema: { type: string }
 *       - in: query
 *         name: kondisi
 *         schema: { type: string, enum: [Baik, Rusak, Perlu Ganti, all] }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Daftar barang inventaris
 */
router.get('/', listInventory);

/**
 * @openapi
 * /api/v1/inventories:
 *   post:
 *     summary: Tambah barang inventaris baru (Admin, SuperAdmin)
 *     tags: [Inventories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nama_barang, kategori]
 *             properties:
 *               nama_barang: { type: string, example: "Clipper Wahl Magic Clip" }
 *               kategori: { type: string, example: "Alat Cukur" }
 *               kondisi: { type: string, enum: [Baik, Rusak, Perlu Ganti], default: Baik }
 *               satuan: { type: string, example: "pcs", default: pcs }
 *               jumlah: { type: integer, example: 3, default: 0 }
 *     responses:
 *       201:
 *         description: Barang berhasil ditambahkan
 *       409:
 *         description: Nama barang sudah terdaftar
 */
router.post('/', createInventory);

/**
 * @openapi
 * /api/v1/inventories/{id}:
 *   patch:
 *     summary: Edit barang atau stok inventaris (Admin, SuperAdmin)
 *     tags: [Inventories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Data inventaris diperbarui
 *       404:
 *         description: Barang tidak ditemukan
 */
router.patch('/:id', updateInventory);

/**
 * @openapi
 * /api/v1/inventories/{id}:
 *   delete:
 *     summary: Hapus barang inventaris (Admin, SuperAdmin)
 *     tags: [Inventories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Barang dihapus
 *       404:
 *         description: Barang tidak ditemukan
 */
router.delete('/:id', deleteInventory);

export default router;

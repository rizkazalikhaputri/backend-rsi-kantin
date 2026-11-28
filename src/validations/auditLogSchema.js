const { z } = require('zod');

// Tanggal harus format YYYY-MM-DD dan benar-benar ada di kalender
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
  .refine((value) => {
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }, 'Tanggal tidak ada di kalender');

const positiveInt = z.coerce.number().int().positive();

// Parameter dari GET /api/audit-logs.
// strictObject: parameter yang tidak dikenal ditolak 400.
const listQuery = z
  .strictObject({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    action: z.string().max(50).optional(),
    targetTable: z.string().max(50).optional(),
    targetId: positiveInt.optional(),
    userId: positiveInt.optional(),
    from: dateString.optional(),
    to: dateString.optional(),
  })
  .refine((q) => !(q.from && q.to) || q.from <= q.to, {
    message: 'from tidak boleh lebih besar dari to',
    path: ['from'],
  });

// Parameter :id dari GET /api/audit-logs/:id
const idParam = z.object({ id: positiveInt });

module.exports = { listQuery, idParam };
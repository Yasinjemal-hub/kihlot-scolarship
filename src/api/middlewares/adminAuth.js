const prisma = require('../../db/prisma');
const { verifyToken } = require('../../utils/auth');

function createRequireAdmin({ db = prisma } = {}) {
  return async function requireAdmin(req, res, next) {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid authorization header' });
      }

      const token = authHeader.slice(7).trim();
      const payload = verifyToken(token);

      const admin = await db.admin.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
        },
      });

      if (!admin || !admin.isActive) {
        return res.status(401).json({ error: 'Admin account not found or inactive' });
      }

      req.admin = admin;
      return next();
    } catch {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  };
}

module.exports = {
  requireAdmin: createRequireAdmin(),
  createRequireAdmin,
};

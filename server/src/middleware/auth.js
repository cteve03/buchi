import { ApiError } from '../errors.js';
import { verifyToken } from '../security.js';

/**
 * 解析 Authorization: Bearer <token>，校验 JWT 并加载当前用户。
 * 所有业务路由都从 req.user.id 取用户身份，不信任请求体里的 user_id。
 */
export function requireAuth(db, config) {
  const findUser = db.prepare('SELECT id, username, created_at FROM users WHERE id = ?');

  return function authGuard(req, _res, next) {
    const header = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (!match) {
      throw new ApiError(401, '请先登录');
    }

    let payload;
    try {
      payload = verifyToken(match[1], config);
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        throw new ApiError(401, '登录已过期，请重新登录');
      }
      throw new ApiError(401, '登录状态无效，请重新登录');
    }

    const userId = Number(payload.sub);
    const user = Number.isInteger(userId) ? findUser.get(userId) : null;
    if (!user) {
      throw new ApiError(401, '账号不存在，请重新登录');
    }

    req.user = user;
    next();
  };
}

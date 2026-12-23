export class ApiError extends Error {
  constructor(status, message, code = status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function ok(res, data, status = 200) {
  return res.status(status).json({ code: 0, message: 'ok', data });
}

export function fail(res, status, message, code = status) {
  return res.status(status).json({ code, message, data: null });
}

export function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(400, '资源编号不合法');
  }
  return id;
}

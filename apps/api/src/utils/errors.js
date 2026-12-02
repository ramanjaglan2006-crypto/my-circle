class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function badRequest(message, details, code = 'BAD_REQUEST') {
  return new AppError(400, code, message, details);
}

function unauthorized(message = 'Authentication is required.', code = 'UNAUTHORIZED') {
  return new AppError(401, code, message);
}

function forbidden(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

function notFound(message = 'Resource not found.', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

function conflict(message, code = 'CONFLICT') {
  return new AppError(409, code, message);
}

module.exports = {
  AppError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
};

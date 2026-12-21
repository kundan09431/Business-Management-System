/**
 * Consistent JSON API response helper.
 */
class ApiResponse {
  static success(res, statusCode = 200, message = 'Success', data = null, meta = null) {
    const payload = {
      success: true,
      message,
      data,
    };
    if (meta) {
      payload.meta = meta;
    }
    return res.status(statusCode).json(payload);
  }

  static error(res, statusCode = 500, message = 'Internal Server Error', errors = null) {
    const payload = {
      success: false,
      message,
    };
    if (errors) {
      payload.errors = errors;
    }
    return res.status(statusCode).json(payload);
  }
}

export const success = ApiResponse.success;
export const error = ApiResponse.error;
export default ApiResponse;

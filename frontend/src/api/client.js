/** An error from the API, with its HTTP status and any message per field. */
export class ApiError extends Error {
  constructor(status, { message, details = {} }) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { message: "Can't reach the server. Check your connection and try again." });
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload.error ?? { message: 'Something went wrong. Please try again.' },
    );
  }
  return payload;
}

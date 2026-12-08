const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}

async function request(path, { method = 'GET', body, token, onUnauthorized } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Unable to reach the server. Check your connection and try again.', {
      status: 0,
    });
  }

  const xCache = response.headers.get('X-Cache');
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (response.status === 401) {
    if (typeof onUnauthorized === 'function') {
      onUnauthorized();
    }
    throw new ApiError(data?.message || 'Session expired. Please sign in again.', {
      status: 401,
      errors: data?.errors || null,
      data,
    });
  }

  if (!response.ok || (data && data.success === false)) {
    throw new ApiError(data?.message || `Request failed (${response.status})`, {
      status: response.status,
      errors: data?.errors || null,
      data,
    });
  }

  return {
    data,
    status: response.status,
    headers: {
      xCache,
    },
  };
}

export async function loginRequest({ email, password }) {
  const { data } = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  return data;
}

export async function registerRequest({ name, email, password, phone }) {
  const { data } = await request('/auth/register', {
    method: 'POST',
    body: { name, email, password, phone: phone || undefined },
  });
  return data;
}

export async function fetchHubsRequest({ token, onUnauthorized } = {}) {
  const startedAt = performance.now();
  const res = await request('/hubs', { token, onUnauthorized });
  const durationMs = Math.round((performance.now() - startedAt) * 10) / 10;
  return {
    hubs: res.data?.hubs || [],
    cacheHeader: res.headers.xCache || res.data?.cache || null,
    durationMs,
  };
}

export async function toggleHubOperationalRequest({ hubId, isOperational, token, onUnauthorized }) {
  const { data } = await request(`/hubs/${hubId}`, {
    method: 'PATCH',
    body: typeof isOperational === 'boolean' ? { isOperational } : {},
    token,
    onUnauthorized,
  });
  return data;
}

export async function bookParcelRequest({
  originHubId,
  destinationCity,
  weightKg,
  serviceType,
  token,
  onUnauthorized,
}) {
  const { data } = await request('/parcels', {
    method: 'POST',
    body: { originHubId, destinationCity, weightKg, serviceType },
    token,
    onUnauthorized,
  });
  return data;
}

export async function fetchMyParcelsRequest({ token, onUnauthorized }) {
  const { data } = await request('/parcels/my', {
    token,
    onUnauthorized,
  });
  return data?.parcels || [];
}

export async function fetchAllParcelsRequest({ token, onUnauthorized }) {
  const { data } = await request('/parcels', {
    token,
    onUnauthorized,
  });
  return data?.parcels || [];
}

export async function cancelParcelRequest({ parcelId, token, onUnauthorized }) {
  const { data } = await request(`/parcels/${parcelId}/cancel`, {
    method: 'PATCH',
    token,
    onUnauthorized,
  });
  return data;
}

export async function advanceParcelStatusRequest({ parcelId, status, token, onUnauthorized }) {
  const { data } = await request(`/parcels/${parcelId}/status`, {
    method: 'PATCH',
    body: { status },
    token,
    onUnauthorized,
  });
  return data;
}

export { API_BASE_URL };

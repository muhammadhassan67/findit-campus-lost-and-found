import { io } from 'socket.io-client';

const API_BASE = import.meta.env.VITE_API_URL || '';

export const socket = io(API_BASE || window.location.origin, {
  autoConnect: true,
});

async function request(path, options = {}) {
  const token = localStorage.getItem('findit_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('Unable to reach the server. Please make sure the service is running and try again.');
  }

  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

export const api = {
  // Auth
  signup: (payload) =>
    request('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),

  // Items
  getItems: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/items${qs ? `?${qs}` : ''}`);
  },
  getMyItems: () => request('/api/items?mine=true'),
  getItemDetail: (id, { finderPin = '', claimToken = '' } = {}) => {
    const headers = {};
    if (finderPin) headers['x-finder-pin'] = finderPin;
    if (claimToken) headers['x-claim-token'] = claimToken;
    return request(`/api/items/${id}`, { headers });
  },
  createItem: (payload) =>
    request('/api/items', { method: 'POST', body: JSON.stringify(payload) }),
  updateOwnItem: (id, payload, finderPin = '') =>
    request(`/api/items/${id}`, {
      method: 'PATCH',
      headers: finderPin ? { 'x-finder-pin': finderPin } : {},
      body: JSON.stringify(payload),
    }),
  markItemDone: (id, finderPin = '') =>
    request(`/api/items/${id}/done`, {
      method: 'PATCH',
      headers: finderPin ? { 'x-finder-pin': finderPin } : {},
    }),
  deleteOwnItem: (id, finderPin = '') =>
    request(`/api/items/${id}`, {
      method: 'DELETE',
      headers: finderPin ? { 'x-finder-pin': finderPin } : {},
    }),

  // Claims
  submitClaim: (itemId, payload) =>
    request(`/api/items/${itemId}/claims`, { method: 'POST', body: JSON.stringify(payload) }),
  updateClaimStatus: (claimId, status, finderPin = '') =>
    request(`/api/claims/${claimId}`, {
      method: 'PATCH',
      headers: finderPin ? { 'x-finder-pin': finderPin } : {},
      body: JSON.stringify({ status, finder_pin: finderPin }),
    }),

  // Feedback
  submitFeedback: (payload) =>
    request('/api/feedback', { method: 'POST', body: JSON.stringify(payload) }),
  adminMarkFeedbackRead: (id, pin) =>
    request(`/api/admin/feedback/${id}/read`, {
      method: 'PATCH',
      headers: { 'x-admin-pin': pin },
    }),
  adminDeleteFeedback: (id, pin) =>
    request(`/api/admin/feedback/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-pin': pin },
    }),

  // Admin
  adminOverview: (pin, params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/admin/overview${qs ? `?${qs}` : ''}`, {
      headers: { 'x-admin-pin': pin },
    });
  },
  adminUpdateItem: (id, status, pin) =>
    request(`/api/admin/items/${id}`, {
      method: 'PATCH',
      headers: { 'x-admin-pin': pin },
      body: JSON.stringify({ status }),
    }),
  adminDeleteItem: (id, pin) =>
    request(`/api/admin/items/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-pin': pin },
    }),
};

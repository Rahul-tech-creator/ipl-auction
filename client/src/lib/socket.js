import axios from 'axios';
import { io } from 'socket.io-client';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export const API_BASE = rawApiUrl.trim().replace(/\/+$/, '');

axios.defaults.withCredentials = true;

export const socket = io(API_BASE, {
  autoConnect: true,
  withCredentials: true,
  transports: ['websocket', 'polling']
});

export function getOrCreateClientId() {
  const existing = sessionStorage.getItem('ipl_client_id');
  if (existing) return existing;
  const generated = `u-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
  sessionStorage.setItem('ipl_client_id', generated);
  return generated;
}

export function saveSession(roomCode, name) {
  sessionStorage.setItem('ipl_room_code', roomCode);
  if (name) sessionStorage.setItem('ipl_display_name', name);
}

export function loadSession() {
  return {
    roomCode: sessionStorage.getItem('ipl_room_code') || '',
    name: sessionStorage.getItem('ipl_display_name') || '',
    clientId: getOrCreateClientId()
  };
}

export function clearSessionRoom() {
  sessionStorage.removeItem('ipl_room_code');
}

export function saveAuthToken(token) {
  if (token) localStorage.setItem('ipl_auth_token', token);
  else localStorage.removeItem('ipl_auth_token');
}

export function loadAuthToken() {
  return localStorage.getItem('ipl_auth_token') || '';
}

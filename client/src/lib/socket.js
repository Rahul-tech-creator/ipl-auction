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

const CLIENT_COOKIE_NAME = 'ipl_auction_client_id';
const ROOM_KEY = 'ipl_room_code';
const NAME_KEY = 'ipl_display_name';

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function writeCookie(name, value, maxAge = 86400) {
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax`;
}

export function getOrCreateClientId() {
  const fromCookie = readCookie(CLIENT_COOKIE_NAME);
  const fromStorage = localStorage.getItem(CLIENT_COOKIE_NAME) || '';
  const existing = fromCookie || fromStorage;
  if (existing) {
    if (!fromCookie) writeCookie(CLIENT_COOKIE_NAME, existing, 86400);
    if (!fromStorage) localStorage.setItem(CLIENT_COOKIE_NAME, existing);
    return existing;
  }
  const generated = `u-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
  writeCookie(CLIENT_COOKIE_NAME, generated, 86400);
  localStorage.setItem(CLIENT_COOKIE_NAME, generated);
  return generated;
}

export function saveSession(roomCode, name) {
  if (roomCode) {
    localStorage.setItem(ROOM_KEY, roomCode);
    writeCookie('ipl_auction_room_code', roomCode, 86400);
  }
  if (name) {
    localStorage.setItem(NAME_KEY, name);
    writeCookie('ipl_auction_display_name', name, 86400);
  }
}

export function loadSession() {
  return {
    roomCode: localStorage.getItem(ROOM_KEY) || readCookie('ipl_auction_room_code') || '',
    name: localStorage.getItem(NAME_KEY) || readCookie('ipl_auction_display_name') || '',
    clientId: getOrCreateClientId()
  };
}

export function clearSessionRoom() {
  localStorage.removeItem(ROOM_KEY);
  document.cookie = 'ipl_auction_room_code=; max-age=0; path=/; SameSite=Lax';
}

export function saveAuthToken(token) {
  if (token) localStorage.setItem('ipl_auth_token', token);
  else localStorage.removeItem('ipl_auth_token');
}

export function loadAuthToken() {
  return localStorage.getItem('ipl_auth_token') || '';
}

/**
 * Web Crypto API 加密引擎
 * 替代 Node.js crypto，使用 AES-256-GCM + PBKDF2
 */
/* eslint-disable no-unused-vars */
var Crypto = (function () {
  'use strict';

  var PBKDF2_ITERATIONS = 100000;
  var KEY_LENGTH = 256; // bits
  var IV_LENGTH = 12;   // bytes
  var SALT_LENGTH = 16; // bytes

  function getRandomBytes(len) {
    return crypto.getRandomValues(new Uint8Array(len));
  }

  function bufToBase64(buf) {
    var bytes = new Uint8Array(buf);
    var binary = '';
    for (var i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function base64ToBuf(b64) {
    var binary = atob(b64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  async function deriveKey(password, salt) {
    var enc = new TextEncoder();
    var keyMaterial = await crypto.subtle.importKey(
      'raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: KEY_LENGTH },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * 加密明文
   * @returns {Promise<{ciphertext, iv, salt, authTag}>}
   */
  async function encrypt(plaintext, masterPassword) {
    var salt = getRandomBytes(SALT_LENGTH);
    var iv = getRandomBytes(IV_LENGTH);
    var key = await deriveKey(masterPassword, salt);
    var enc = new TextEncoder();
    var encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      enc.encode(plaintext)
    );
    // AES-GCM 的输出包含 ciphertext + authTag(最后16字节)
    var encBytes = new Uint8Array(encrypted);
    var ciphertext = encBytes.slice(0, encBytes.length - 16);
    var authTag = encBytes.slice(encBytes.length - 16);
    return {
      ciphertext: bufToBase64(ciphertext),
      iv: bufToBase64(iv),
      salt: bufToBase64(salt),
      authTag: bufToBase64(authTag),
    };
  }

  /**
   * 解密密文
   * @returns {Promise<string>}
   */
  async function decrypt(payload, masterPassword) {
    var salt = new Uint8Array(base64ToBuf(payload.salt));
    var iv = new Uint8Array(base64ToBuf(payload.iv));
    var ciphertext = new Uint8Array(base64ToBuf(payload.ciphertext));
    var authTag = new Uint8Array(base64ToBuf(payload.authTag));
    var key = await deriveKey(masterPassword, salt);
    // 拼接 ciphertext + authTag 给 AES-GCM
    var combined = new Uint8Array(ciphertext.length + authTag.length);
    combined.set(ciphertext);
    combined.set(authTag, ciphertext.length);
    var decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      combined
    );
    return new TextDecoder().decode(decrypted);
  }

  /**
   * 哈希主密码（用于验证）
   * @returns {Promise<{hash, salt}>}
   */
  async function hashPassword(masterPassword) {
    var salt = getRandomBytes(SALT_LENGTH);
    var enc = new TextEncoder();
    var keyMaterial = await crypto.subtle.importKey(
      'raw', enc.encode(masterPassword), 'PBKDF2', false, ['deriveBits']
    );
    var bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      keyMaterial,
      KEY_LENGTH
    );
    return {
      hash: bufToBase64(bits),
      salt: bufToBase64(salt),
    };
  }

  /**
   * 验证密码
   * @returns {Promise<boolean>}
   */
  async function verifyPassword(inputPassword, stored) {
    var salt = new Uint8Array(base64ToBuf(stored.salt));
    var enc = new TextEncoder();
    var keyMaterial = await crypto.subtle.importKey(
      'raw', enc.encode(inputPassword), 'PBKDF2', false, ['deriveBits']
    );
    var bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      keyMaterial,
      KEY_LENGTH
    );
    return bufToBase64(bits) === stored.hash;
  }

  return {
    encrypt: encrypt,
    decrypt: decrypt,
    hashPassword: hashPassword,
    verifyPassword: verifyPassword,
  };
})();

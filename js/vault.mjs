const utf8 = new TextEncoder();

export function encode(bytes) {
  let s = '';
  for (const byte of bytes) s += String.fromCharCode(byte);
  return btoa(s);
}

function decode(base64) {
  return Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
}

export function randomBytes(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

export async function deriveSecret(password, salt) {
  const material = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: decode(salt), iterations: 600000,
  }, material, 256);
  return encode(new Uint8Array(bits));
}

export async function openVault(login, secret) {
  const key = await crypto.subtle.importKey('raw', decode(secret), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const additionalData = utf8.encode('l2-artifacts:v1:' + login);
  return {
    async seal(state) {
      const iv = randomBytes(12);
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, key, utf8.encode(JSON.stringify(state)));
      return { iv: encode(iv), data: encode(new Uint8Array(data)) };
    },
    async read({ iv, data }) {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv), additionalData }, key, decode(data));
      return JSON.parse(new TextDecoder().decode(plain));
    },
  };
}

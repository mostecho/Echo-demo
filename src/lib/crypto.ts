import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';

const ITER = 150_000;

/**
 * 构建时加密：PBKDF2-SHA256 派生密钥，AES-256-GCM 加密。
 * 密码不会出现在产物里，浏览器端用 WebCrypto 以相同参数解密（见 scripts/client.ts）。
 */
export function encryptHtml(html: string, password: string) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = pbkdf2Sync(password, salt, ITER, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(html, 'utf8'), cipher.final()]);
  // WebCrypto 的 AES-GCM 期望密文末尾附带 16 字节认证标签
  const data = Buffer.concat([body, cipher.getAuthTag()]);
  return { salt: salt.toString('base64'), iv: iv.toString('base64'), data: data.toString('base64'), iter: ITER };
}

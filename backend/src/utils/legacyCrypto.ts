import crypto from "crypto";

const LEGACY_METHOD = "aes-256-cbc";
const LEGACY_SECRET_KEY = process.env.LEGACY_SECRET_KEY || "1To5!!2019*123";
const LEGACY_SECRET_IV = process.env.LEGACY_SECRET_IV || "11670059";

function getLegacyKeyAndIv(): { key: Buffer; iv: Buffer } {
    const keyHex = crypto
        .createHash("sha256")
        .update(LEGACY_SECRET_KEY)
        .digest("hex")
        .slice(0, 32);
    const ivHex = crypto
        .createHash("sha256")
        .update(LEGACY_SECRET_IV)
        .digest("hex")
        .slice(0, 16);

    return {
        key: Buffer.from(keyHex, "utf8"),
        iv: Buffer.from(ivHex, "utf8"),
    };
}

/**
 * Cifra un valor de forma 100% idéntica a EventoController::encryption() en Laravel legacy:
 * base64_encode(openssl_encrypt($string, 'AES-256-CBC', hash('sha256', SECRET_KEY), 0, substr(hash('sha256', SECRET_IV), 0, 16)))
 */
export function legacyEncrypt(value: string | number): string {
    const { key, iv } = getLegacyKeyAndIv();
    const cipher = crypto.createCipheriv(LEGACY_METHOD, key, iv);
    let encrypted = cipher.update(String(value), "utf8", "base64");
    encrypted += cipher.final("base64");
    return Buffer.from(encrypted, "utf8").toString("base64");
}

/**
 * Descifra un token generado por EventoController::encryption() en Laravel legacy o por legacyEncrypt().
 */
export function legacyDecrypt(token: string): string | null {
    try {
        const innerBase64 = Buffer.from(String(token || "").trim(), "base64").toString("utf8");
        if (!innerBase64) return null;

        const { key, iv } = getLegacyKeyAndIv();
        const decipher = crypto.createDecipheriv(LEGACY_METHOD, key, iv);
        let decrypted = decipher.update(innerBase64, "base64", "utf8");
        decrypted += decipher.final("utf8");
        return decrypted;
    } catch {
        return null;
    }
}

export const isSafeSiyuanId = (value) => /^[0-9]{14}-[0-9a-z]{7}$/.test(String(value || ""));

export const isSafeFolderName = (value) => {
    const text = String(value || "");
    return text.length > 0 && text.length <= 1024 && !/[\r\n\u0000]/.test(text);
};

export const isSafeAccount = (value) => {
    const text = String(value || "").trim();
    return text.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
};

export const clampNumber = (value, min, max, fallback) => {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        return fallback;
    }
    return Math.min(max, Math.max(min, Math.round(number)));
};

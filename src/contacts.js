import { isValidEmail, normalizeRecipients } from "./mailer.js";

export const normalizeContact = (raw) => {
    const email = String(raw && raw.email || "").trim().toLowerCase();
    if (!isValidEmail(email)) {
        return null;
    }
    return {
        email,
        name: String(raw && raw.name || "").trim().slice(0, 80),
        favorite: Boolean(raw && raw.favorite),
        count: Number.isFinite(Number(raw && raw.count)) ? Math.max(0, Math.round(Number(raw.count))) : 0,
        lastUsed: Number(raw && raw.lastUsed) || 0,
        createdAt: Number(raw && raw.createdAt) || Date.now(),
    };
};

export const normalizeContacts = (raw) => (Array.isArray(raw) ? raw.map(normalizeContact).filter(Boolean) : []);

export const sortContacts = (contacts) => [...contacts].sort((left, right) => (
    Number(right.favorite) - Number(left.favorite)
    || right.count - left.count
    || right.lastUsed - left.lastUsed
    || left.email.localeCompare(right.email)
));

export const matchContacts = (contacts, query, limit = 8) => {
    const text = String(query || "").trim().toLowerCase();
    const list = text
        ? contacts.filter((contact) => contact.email.includes(text) || contact.name.toLowerCase().includes(text))
        : contacts;
    return sortContacts(list).slice(0, limit);
};

export const mergeRecipients = (contacts, emails, now = Date.now()) => {
    const map = new Map(contacts.map((contact) => [contact.email, contact]));
    for (const email of normalizeRecipients(emails)) {
        const key = email.toLowerCase();
        const existing = map.get(key);
        if (existing) {
            existing.count += 1;
            existing.lastUsed = now;
        } else {
            map.set(key, {
                email: key,
                name: "",
                favorite: false,
                count: 1,
                lastUsed: now,
                createdAt: now,
            });
        }
    }
    return Array.from(map.values());
};

export const upsertContact = (contacts, input) => {
    const contact = normalizeContact(input);
    if (!contact) {
        return contacts;
    }
    const index = contacts.findIndex((item) => item.email === contact.email);
    if (index < 0) {
        return [...contacts, { ...contact, count: 0 }];
    }
    const next = contacts.slice();
    next[index] = {
        ...next[index],
        name: contact.name || next[index].name,
        favorite: Boolean(input && input.favorite) || next[index].favorite,
    };
    return next;
};

export const toggleFavorite = (contacts, email) => contacts.map((contact) => (
    contact.email === String(email || "").toLowerCase()
        ? { ...contact, favorite: !contact.favorite }
        : contact
));

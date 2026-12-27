const LOCK_TTL = 20000;

export class LeaderLock {
    constructor(scope) {
        this.key = `mail-inbox:leader:${scope || "default"}`;
        this.id = (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function")
            ? globalThis.crypto.randomUUID()
            : `leader-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        this.leader = false;
        this.heartbeatTimer = null;
        this.onChange = null;
    }

    read() {
        try {
            const raw = localStorage.getItem(this.key);
            if (!raw) {
                return null;
            }
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object") {
                return null;
            }
            return parsed;
        } catch (error) {
            return null;
        }
    }

    write() {
        try {
            localStorage.setItem(this.key, JSON.stringify({ id: this.id, ts: Date.now() }));
        } catch (error) {
            // localStorage 不可用时退化为单窗口模式。
        }
    }

    acquire() {
        const current = this.read();
        const now = Date.now();
        if (!current || current.id === this.id || now - Number(current.ts || 0) > LOCK_TTL) {
            this.leader = true;
            this.write();
            return true;
        }
        this.leader = false;
        return false;
    }

    isLeader() {
        if (!this.leader) {
            return false;
        }
        const current = this.read();
        if (current && current.id !== this.id) {
            this.leader = false;
            return false;
        }
        return true;
    }

    start() {
        this.acquire();
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
        }
        this.heartbeatTimer = setInterval(() => {
            if (this.leader && this.isLeader()) {
                this.write();
            } else if (this.acquire()) {
                if (typeof this.onChange === "function") {
                    this.onChange(true);
                }
            }
        }, 5000);
    }

    stop() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        if (this.leader) {
            const current = this.read();
            if (current && current.id === this.id) {
                try {
                    localStorage.removeItem(this.key);
                } catch (error) {
                    // 忽略。
                }
            }
        }
        this.leader = false;
    }
}

export const sessions = new Map();
export function getSession(userId) {
    if (!sessions.has(userId)) {
        sessions.set(userId, { step: 'IDLE' });
    }
    return sessions.get(userId);
}

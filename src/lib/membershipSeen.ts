// Remembers, on this device, that an account has had a Flock membership. The
// account page then still offers "Membership and billing" if the Flock is
// closed for a while, without asking anything about memberships for everyone
// else. One small flag per account, no details.
const key = (userId: string) => `kya_membership_seen:${userId}`;

export function noteMembership(userId: string): void {
  try { localStorage.setItem(key(userId), "1"); } catch { /* private mode: the link shows while the Flock is open */ }
}

export function membershipSeen(userId: string): boolean {
  try { return localStorage.getItem(key(userId)) === "1"; } catch { return false; }
}

import { HttpException, HttpStatus } from '@nestjs/common';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

/**
 * Slows down password guessing: after 10 failed logins for the same email or from the same IP address
 * within 15 minutes, further attempts are refused until the window passes. Kept in memory, which is
 * enough for one server; a successful login clears the email's counter.
 */
export class LoginThrottle {
  private readonly failures = new Map<string, number[]>();

  private recent(key: string, now: number) {
    const list = (this.failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    if (list.length) this.failures.set(key, list);
    else this.failures.delete(key);
    return list;
  }

  assertAllowed(email: string, ip: string) {
    const now = Date.now();
    for (const key of [`e:${email}`, `i:${ip}`]) {
      const list = this.recent(key, now);
      if (list.length >= MAX_FAILURES) {
        const wait = Math.ceil((WINDOW_MS - (now - list[0])) / 60_000);
        throw new HttpException(
          `Too many failed sign-in attempts. Try again in ${wait} minute${wait === 1 ? '' : 's'}.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  fail(email: string, ip: string) {
    const now = Date.now();
    for (const key of [`e:${email}`, `i:${ip}`]) this.failures.set(key, [...this.recent(key, now), now]);
    if (this.failures.size > 10_000) this.failures.clear(); // memory safety valve
  }

  succeed(email: string) {
    this.failures.delete(`e:${email}`);
  }
}

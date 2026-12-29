import type { User } from "../world";

// A server never needs your password back, only a way to recognize it. So it
// stores a hash: easy to compute forwards, no way to run backwards.
//
// Argon2id is slow and memory-hungry on purpose. One sign-in doesn't notice.
// Someone trying a billion guesses against a stolen table does.
export function hashPassword(password: string): Promise<string> {
  // OWASP's minimum: 19 MiB of memory and 2 passes. The result holds the
  // settings, a random salt and the hash, so verifying needs nothing else.
  return Bun.password.hash(password, {
    algorithm: "argon2id",
    memoryCost: 19_456,
    timeCost: 2,
  });
}

// Verified when the username doesn't exist, so that answer takes as long as a
// wrong password. Otherwise the timing tells a stranger who has an account.
const nobodysHash = hashPassword(crypto.randomUUID());

export async function findUserByPassword<Person extends User>(
  users: Person[],
  username: string,
  password: string,
): Promise<Person | null> {
  const user = users.find(({ id }) => id === username);
  const matches = await Bun.password.verify(
    password,
    user?.passwordHash ?? (await nobodysHash),
  );
  return user && matches ? user : null;
}

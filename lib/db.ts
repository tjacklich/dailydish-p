import { neon } from "@neondatabase/serverless";

type NeonClient = ReturnType<typeof neon>;

let client: NeonClient | null = null;

function getSqlClient(): NeonClient {
  if (client) {
    return client;
  }

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set");
  }

  client = neon(databaseUrl);
  return client;
}

const sqlProxyTarget = function sqlProxy() {} as unknown as NeonClient;

export const sql = new Proxy(
  sqlProxyTarget,
  {
    apply(_target, _thisArg, argArray) {
      return Reflect.apply(getSqlClient(), undefined, argArray);
    },
    get(_target, property) {
      const value = getSqlClient()[property as keyof NeonClient];
      return typeof value === "function" ? value.bind(getSqlClient()) : value;
    },
  },
) as NeonClient;

import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { Store, VisitRecord } from "./store";

// Any fixed number works; it only has to be the same for every writer of the visitors table.
const VISITOR_LOCK = 730_016;

export function neonStore(databaseUrl: string): Store {
  const sql = neon(databaseUrl);

  return {
    async recordVisit({ cookieId, deviceHash, city, country }) {
      const known = (await sql`
        select id, serial, city, country, (select count(*)::int from visitors) as total
        from visitors
        where id = ${cookieId}::uuid or device_hash = ${deviceHash}
        order by (id = ${cookieId}::uuid) desc nulls last
        limit 1
      `) as VisitRecord[];
      if (known[0]) return known[0];

      // The lock makes first visits queue up, so serials have no gaps and always match the total.
      // Read committed gives the insert a fresh view once the lock is held.
      const [, , created] = await sql.transaction(
        [
          sql`select pg_advisory_xact_lock(${VISITOR_LOCK}::bigint)`,
          sql`
            insert into visitors (id, serial, device_hash, city, country)
            select ${randomUUID()}::uuid, coalesce(max(serial), 0) + 1, ${deviceHash}::text, ${city}::text, ${country}::text
            from visitors
            on conflict (device_hash) do nothing
          `,
          sql`
            select id, serial, city, country, (select count(*)::int from visitors) as total
            from visitors
            where device_hash = ${deviceHash}
          `,
        ],
        { isolationLevel: "ReadCommitted" },
      );
      const row = (created as VisitRecord[])[0];
      if (!row) throw new Error("The new visitor row was not found after insert");
      return row;
    },

    async saveMessage(message, hourlyLimit) {
      const [, inserted] = await sql.transaction(
        [
          sql`select pg_advisory_xact_lock(hashtextextended(${message.senderHash}, 0))`,
          sql`
            insert into messages (id, name, contact, details, intent, source, sender_hash)
            select ${message.id}::uuid, ${message.name}::text, ${message.contact}::text, ${message.details}::text,
                   ${message.intent}::text, ${message.source}::text, ${message.senderHash}::text
            where (
              select count(*) from messages
              where sender_hash = ${message.senderHash} and created_at > now() - interval '1 hour'
            ) < ${hourlyLimit}::int
            returning id
          `,
        ],
        { isolationLevel: "ReadCommitted" },
      );
      return inserted.length > 0 ? "saved" : "limited";
    },

    async markEmailed(messageId) {
      await sql`update messages set emailed_at = now() where id = ${messageId}::uuid`;
    },
  };
}

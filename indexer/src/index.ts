import { type Database as DatabaseType } from "better-sqlite3";
import { streamTransactions } from "./stream-tx";
import { extractAndSaveEvents } from "./extractor";
import { getTime, toNumber } from "./utils";
import Database from "better-sqlite3";
import env from "./env";

async function* streamAndPersistTransactions({
  db,
  ...opts
}: Omit<Parameters<typeof streamTransactions>[number], "startingVersion"> & {
  db: DatabaseType;
}) {
  db.exec(`
        CREATE TABLE IF NOT EXISTS processor_status(
            processor TEXT NOT NULL,
            last_success_version INTEGER NOT NULL,
            last_transaction_timestamp TIMESTAMP NOT NULL,
            last_updated TIMESTAMP NOT NULL,
            PRIMARY KEY (processor)
        )
    `);

  db.exec(`
        CREATE TABLE IF NOT EXISTS mints (
            transaction_version INTEGER NOT NULL,
            mint_to TEXT NOT NULL,
            amount TEXT NOT NULL,
            metadata JSON NOT NULL,
            creation_timestamp INTEGER NOT NULL,
            PRIMARY KEY (transaction_version)
        )
    `);

  db.exec(`
        CREATE TABLE IF NOT EXISTS vault_changes (
            transaction_version INTEGER NOT NULL,
            user TEXT NOT NULL,
            amount TEXT NOT NULL,
            action TEXT NOT NULL CHECK(action IN ('deposit', 'withdrawal')),
            balance_before TEXT NOT NULL,
            balance_after TEXT NOT NULL,
            metadata JSON NOT NULL,
            creation_timestamp INTEGER NOT NULL,
            PRIMARY KEY (transaction_version)
        )
    `);

  const lastSuccessVersion = db
    .prepare(
      `SELECT last_success_version FROM processor_status WHERE processor = ?`
    )
    .get(env.PROCESSOR_NAME) as { last_success_version: number } | undefined;

  const startingVersion = lastSuccessVersion
    ? lastSuccessVersion.last_success_version + 1
    : toNumber(env.STARTING_VERSION);

  for await (const streamOutput of streamTransactions({
    ...opts,
    startingVersion: BigInt(startingVersion),
  })) {
    yield streamOutput;

    if (streamOutput.type === "data") {
      for (const transaction of streamOutput.transactions)
        extractAndSaveEvents(db, transaction);

      const lastSuccessTx =
        streamOutput.transactions[streamOutput.transactions.length - 1];

      db.prepare(
        `
            INSERT INTO processor_status(processor, last_success_version, last_transaction_timestamp, last_updated)
            VALUES(?, ?, ?, ?)
            ON CONFLICT(processor)
            DO UPDATE SET
                last_success_version = excluded.last_success_version,
                last_transaction_timestamp = excluded.last_transaction_timestamp,
                last_updated = excluded.last_updated
        `
      ).run(
        env.PROCESSOR_NAME,
        lastSuccessTx.version,
        lastSuccessTx.timestamp?.seconds,
        getTime()
      );
    }
  }
}

const run = async () => {
  const db = new Database("../data.db");
  db.pragma("journal_mode = WAL");

  for await (const streamOutput of streamAndPersistTransactions({
    db,
    url: env.INDEXER_GRPC_URL,
    apiKey: env.APTOS_API_KEY,
  })) {
    switch (streamOutput.type) {
      case "data": {
        const startVersion = streamOutput.transactions[0].version!;
        const endVersion =
          streamOutput.transactions[streamOutput.transactions.length - 1]
            .version!;

        console.debug(
          `Got ${streamOutput.transactions.length} transaction(s) from version ${startVersion} to ${endVersion}.`
        );
        break;
      }

      case "error": {
        console.error(streamOutput.error);
        break;
      }

      case "metadata": {
        console.log(streamOutput.metadata);
        break;
      }

      case "status": {
        console.log(streamOutput.status);
        break;
      }
    }
  }
};

run();

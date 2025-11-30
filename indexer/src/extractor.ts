import { type Database as DatabaseType } from "better-sqlite3";
//@ts-ignore
import { Transaction } from "@aptos-labs/aptos-protos/dist/esm/index.aptos.transaction.v1";
import { getTime, standardizeAddress, stringifyJSON, toNumber } from "./utils";
import env from "./env";

export const extractAndSaveEvents = async (
  db: DatabaseType,
  transaction: Transaction
) => {
  if (!transaction.user || !transaction.user.events) {
    return;
  }

  for (let i = 0; i < transaction.user.events.length; i++) {
    const txEvent = transaction.user.events[i];
    const eventType = (txEvent.typeStr || "").split("::");
    if (eventType.length < 3) {
      continue;
    }

    const eventTypeAddr = standardizeAddress(eventType[0]);
    if (
      `${eventTypeAddr}::${eventType[1]}::${eventType[2]}` ===
      `${env.CONTRACT_ADDRESS}::vault::MintEvent`
    ) {
      if (!txEvent.data) {
        console.error(`MintEvent has no data: ${JSON.stringify(txEvent)}`);
        continue;
      }

      const eventData: {
        to: string;
        amount: string;
      } = JSON.parse(txEvent.data);

      console.debug(`MintEvent data: ${JSON.stringify(eventData)}`);

      const recipientAddr = standardizeAddress(eventData.to);
      const amount = eventData.amount;
      const timestamp = getTime();

      db.prepare(
        `
        INSERT INTO mints(
          transaction_version,
          mint_to,
          amount,
          metadata,
          creation_timestamp
        ) VALUES(?, ?, ?, ?, ?)
        `
      ).run(
        toNumber(transaction.version),
        recipientAddr,
        amount,
        stringifyJSON(transaction),
        timestamp
      );
    }

    if (
      `${eventTypeAddr}::${eventType[1]}::${eventType[2]}` ===
      `${env.CONTRACT_ADDRESS}::vault::DepositEvent`
    ) {
      if (!txEvent.data) {
        console.error(`DepositEvent has no data: ${JSON.stringify(txEvent)}`);
        continue;
      }

      const eventData: {
        user: string;
        amount: string;
        new_vault_balance: string;
      } = JSON.parse(txEvent.data);
      console.debug(`DepositEvent data: ${JSON.stringify(eventData)}`);

      const depositorAddr = standardizeAddress(eventData.user);
      const amount = eventData.amount;
      const newBalance = eventData.new_vault_balance;
      const timestamp = getTime();
      const balanceBefore = (BigInt(newBalance) - BigInt(amount)).toString();

      db.prepare(
        `
        INSERT INTO vault_changes(
          transaction_version,
          user,
          amount,
          action,
          balance_before,
          balance_after,
          metadata,
          creation_timestamp
        ) VALUES(?, ?, ?, ?, ?, ?, ?, ?)
        `
      ).run(
        toNumber(transaction.version),
        depositorAddr,
        amount,
        "deposit",
        balanceBefore,
        newBalance,
        stringifyJSON(transaction),
        timestamp
      );
    }

    if (
      `${eventTypeAddr}::${eventType[1]}::${eventType[2]}` ===
      `${env.CONTRACT_ADDRESS}::vault::WithdrawEvent`
    ) {
      if (!txEvent.data) {
        console.error(`WithdrawEvent has no data: ${JSON.stringify(txEvent)}`);
        continue;
      }

      const eventData: {
        to: string;
        amount: string;
        new_vault_balance: string;
      } = JSON.parse(txEvent.data);
      console.debug(`WithdrawEvent data: ${JSON.stringify(eventData)}`);

      const recipientAddr = standardizeAddress(eventData.to);
      const amount = eventData.amount;
      const newBalance = eventData.new_vault_balance;
      const timestamp = getTime();
      const balanceBefore = (BigInt(newBalance) + BigInt(amount)).toString();

      db.prepare(
        `
        INSERT INTO vault_changes(
          transaction_version,
          user,
          amount,
          action,
          balance_before,
          balance_after,
          metadata,
          creation_timestamp
        ) VALUES(?, ?, ?, ?, ?, ?, ?, ?)
        `
      ).run(
        toNumber(transaction.version),
        recipientAddr,
        amount,
        "withdrawal",
        balanceBefore,
        newBalance,
        stringifyJSON(transaction),
        timestamp
      );
    }
  }
};

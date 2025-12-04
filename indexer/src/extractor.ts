import { type Database as DatabaseType } from "better-sqlite3";
//@ts-ignore
import { Transaction } from "@aptos-labs/aptos-protos/dist/esm/index.aptos.transaction.v1";
import { standardizeAddress, stringifyJSON, timestampToISO } from "./utils";

export const extractAndSaveEvents = async (
  db: DatabaseType,
  transaction: Transaction
) => {
  db.prepare(
    `
    INSERT INTO transactions (
      transaction_version,
      timestamp,
      success,
      gas_used,
      gas_unit_price,
      max_gas_amount,
      vm_status,
      metadata,
      changes,
      events,
      epoch,
      block_height,
      sender,
      module_address,
      module_name,
      module_entry_function_id_str,
      function_type_arguments,
      function_arguments,
      signature
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
  ).run(
    transaction.version.toString(),
    timestampToISO(transaction.timestamp),
    transaction.info.success === true ? 1 : 0,
    transaction.info.gasUsed.toString(),
    transaction.user?.request?.gasUnitPrice?.toString() ?? null,
    transaction.user?.request?.maxGasAmount?.toString() ?? null,
    transaction.info.vmStatus,
    stringifyJSON(transaction),
    transaction.info?.changes ? stringifyJSON(transaction.info.changes) : null,
    transaction.user?.events ? stringifyJSON(transaction.user.events) : null,
    transaction.epoch.toString(),
    transaction.blockHeight.toString(),
    transaction.user?.request?.sender
      ? standardizeAddress(transaction.user.request.sender)
      : null,
    transaction.user?.request?.payload?.entryFunctionPayload?.function?.module
      ?.address
      ? standardizeAddress(
          transaction.user.request.payload.entryFunctionPayload.function.module
            .address
        )
      : null,
    transaction.user?.request?.payload?.entryFunctionPayload?.function?.module
      ?.name ?? null,
    transaction.user?.request?.payload?.entryFunctionPayload
      ?.entryFunctionIdStr ?? null,
    transaction.user?.request?.payload?.entryFunctionPayload?.typeArguments
      ? stringifyJSON(
          transaction.user.request.payload.entryFunctionPayload.typeArguments
        )
      : null,
    transaction.user?.request?.payload?.entryFunctionPayload?.arguments
      ? stringifyJSON(
          transaction.user.request.payload.entryFunctionPayload.arguments
        )
      : null,
    transaction.user?.request?.signature
      ? stringifyJSON(transaction.user.request.signature)
      : null
  );
};

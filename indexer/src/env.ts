import z from "zod";
import dotenv from "dotenv";
dotenv.config();

const schema = z.object({
  PROCESSOR_NAME: z.string().default("my_processor"),
  APTOS_API_KEY: z.string(),
  INDEXER_GRPC_URL: z.string().default("grpc.testnet.aptoslabs.com:443"),
  STARTING_VERSION: z.string().default("7039030062"),
  CONTRACT_ADDRESS: z
    .string()
    .default(
      "0x058e73b5a33ead5d9d2c2c30e43730f3863712bfd1a87c55094e6acdb29dc6c3"
    ),
});

export default schema.parse(process.env);
